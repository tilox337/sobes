import { useSyncExternalStore } from "react";
import { encodeCloud, decodeCloud } from "./cloud.js";
import {
  emptyState,
  validState,
  mergeStates,
  patchState,
  getRecord,
} from "./core";
const DATA_KEY = "sobes.progress.v1";
const CONFIG_KEY = "sobes.connection.v1";
const DEVICE_KEY = "sobes.device.v1";
let state = emptyState();
let config = { binId: "6b0ed52c9ae09061bb8f1413", key: "", keyType: "access" };
let storageError = "";
const listeners = new Set();
const device = (() => {
  try {
    const id = localStorage.getItem(DEVICE_KEY) || crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
})();
try {
  const stored = JSON.parse(localStorage.getItem(DATA_KEY) || "null");
  if (stored) {
    if (!validState(stored)) throw new Error();
    state = stored;
  }
} catch {
  storageError =
    "Не удалось прочитать локальный прогресс. Экспортируй данные перед очисткой браузера.";
}
try {
  const stored = JSON.parse(localStorage.getItem(CONFIG_KEY) || "null");
  if (stored) config = { ...config, ...stored };
} catch {
  /* configuration is optional */
}
let status = {
  phase: config.key ? "pending" : "local",
  message: config.key ? "Ожидает синхронизации" : "Сохранено на устройстве",
  lastSync: null,
  storageError,
};
let snapshot = { state, config, status };
let dirty = false;
let running = null;
let timer;
function notify() {
  snapshot = { state, config, status };
  listeners.forEach((fn) => fn());
}
function persist(next, remote = false) {
  state = next;
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(state));
    status = { ...status, storageError: "" };
  } catch {
    status = {
      ...status,
      storageError:
        "Память браузера недоступна или заполнена. Выгрузи резервную копию; ответы пока остаются только в открытой вкладке.",
    };
  }
  if (!remote) {
    dirty = true;
    if (config.key) {
      status = {
        ...status,
        phase: "pending",
        message: "Изменения ожидают отправки",
      };
      clearTimeout(timer);
      timer = setTimeout(() => sync().catch(() => {}), 4000);
    }
  }
  notify();
}
export const read = (id) => getRecord(state, id);
export function patch(id, values) {
  persist(patchState(state, id, values, device));
}
export function importBackup(next) {
  if (!validState(next)) throw new Error("Неверный формат резервной копии");
  persist(mergeStates(state, next));
}
export function saveConfig(next) {
  if (!/^[a-f0-9]{24}$/i.test(next.binId) || !next.key.trim())
    throw new Error("Укажи Bin ID из 24 символов и API-ключ");
  config = {
    binId: next.binId.trim(),
    key: next.key.trim(),
    keyType: next.keyType === "master" ? "master" : "access",
  };
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    throw new Error("Не удалось сохранить подключение в браузере");
  }
  status = { ...status, phase: "pending", message: "Подключение сохранено" };
  notify();
}
export function disconnect() {
  clearTimeout(timer);
  config = { ...config, key: "" };
  localStorage.removeItem(CONFIG_KEY);
  status = { ...status, phase: "local", message: "Сохранено на устройстве" };
  notify();
}
async function request(connection, method, body) {
  const payload = body ? await encodeCloud(body) : undefined;
  const response = await fetch(
    `https://api.jsonbin.io/v3/b/${connection.binId}${method === "GET" ? "/latest" : ""}`,
    {
      method,
      signal: AbortSignal.timeout(20000),
      headers: {
        "Content-Type": "application/json",
        [connection.keyType === "master" ? "X-Master-Key" : "X-Access-Key"]:
          connection.key,
        ...(method === "PUT" ? { "X-Bin-Versioning": "false" } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    },
  );
  if (!response.ok)
    throw new Error(
      {
        401: "Ключ не принят",
        403: "Нет прав чтения/записи или исчерпан лимит",
        404: "Bin не найден",
        429: "Лимит запросов JSONBin; повтори позже",
      }[response.status] || `JSONBin: HTTP ${response.status}`,
    );
  const result = await response.json();
  return method === "GET" ? decodeCloud(result.record) : result.record;
}
function sameConnection(a, b) {
  return a.binId === b.binId && a.key === b.key && a.keyType === b.keyType;
}
export function sync({ initialize = false } = {}) {
  if (running) return running;
  if (!config.key) return Promise.resolve();
  const connection = { ...config };
  running = (async () => {
    status = { ...status, phase: "syncing", message: "Синхронизация…" };
    notify();
    try {
      const remote = await request(connection, "GET");
      if (!sameConnection(connection, config)) return;
      const isEmpty =
        remote &&
        typeof remote === "object" &&
        Object.keys(remote).length === 0;
      if (!validState(remote) && !(initialize && isEmpty))
        throw new Error(
          isEmpty
            ? "Bin пуст. Нажми «Инициализировать пустой bin» в настройках."
            : "В bin другой формат данных. Он не был перезаписан. Выбери пустой bin.",
        );
      const cloud = validState(remote) ? remote : emptyState();
      const combined = mergeStates(cloud, state);
      persist(combined, true);
      if (
        JSON.stringify(cloud.records) !== JSON.stringify(combined.records) ||
        !validState(remote)
      ) {
        await request(connection, "PUT", combined);
        if (!sameConnection(connection, config)) return;
        // Acknowledge only what was actually sent. New edits remain queued.
        dirty =
          JSON.stringify(state.records) !== JSON.stringify(combined.records);
      } else dirty = false;
      status = {
        ...status,
        phase: dirty ? "pending" : "synced",
        message: dirty ? "Есть новые изменения" : "Всё синхронизировано",
        lastSync: Date.now(),
      };
      notify();
    } catch (error) {
      if (!sameConnection(connection, config)) return;
      status = {
        ...status,
        phase: "error",
        message:
          error.name === "TimeoutError"
            ? "Сервер не ответил. Ответы сохранены локально."
            : error.message,
      };
      notify();
      throw error;
    }
  })().finally(() => {
    running = null;
    if (dirty && config.key && status.phase !== "error") {
      clearTimeout(timer);
      timer = setTimeout(() => sync().catch(() => {}), 4000);
    }
  });
  return running;
}
window.addEventListener("storage", (event) => {
  if (event.key === DATA_KEY && event.newValue) {
    try {
      const incoming = JSON.parse(event.newValue);
      if (validState(incoming)) {
        const merged = mergeStates(state, incoming);
        if (JSON.stringify(merged) !== JSON.stringify(state)) persist(merged);
      }
    } catch {
      /* keep local copy */
    }
  }
});
let lastPoll = 0;
function poll() {
  if (
    document.visibilityState === "visible" &&
    config.key &&
    navigator.onLine &&
    Date.now() - lastPoll > 55000
  ) {
    lastPoll = Date.now();
    sync().catch(() => {});
  }
}
window.addEventListener("online", () => sync().catch(() => {}));
window.addEventListener("focus", poll);
document.addEventListener("visibilitychange", poll);
setInterval(poll, 60000);
export const useStore = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => snapshot,
  );
if (config.key) setTimeout(() => sync().catch(() => {}), 800);
