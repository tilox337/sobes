import { validState } from "./core.js";

// Repeated field timestamps compress well; keep a single free-tier bin useful
// even after hundreds of answers. Older small uncompressed records still work.
export async function encodeCloud(state) {
  const raw = JSON.stringify(state);
  const bytes = new TextEncoder().encode(raw);
  if (bytes.length < 12000 || typeof CompressionStream === "undefined")
    return state;
  const compressed = new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),
    ).arrayBuffer(),
  );
  let binary = "";
  for (let i = 0; i < compressed.length; i += 8192)
    binary += String.fromCharCode(...compressed.subarray(i, i + 8192));
  const envelope = {
    app: "sobes",
    version: 1,
    encoding: "gzip-base64",
    data: btoa(binary),
  };
  return JSON.stringify(envelope).length < bytes.length ? envelope : state;
}

export async function decodeCloud(value) {
  if (value?.app !== "sobes" || value.encoding !== "gzip-base64") return value;
  if (
    value.version !== 1 ||
    typeof value.data !== "string" ||
    typeof DecompressionStream === "undefined"
  )
    throw new Error(
      "Для чтения облачного прогресса нужен современный браузер с поддержкой gzip",
    );
  const bytes = Uint8Array.from(atob(value.data), (c) => c.charCodeAt(0));
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value: chunk, done } = await reader.read();
      if (done) break;
      total += chunk.length;
      if (total > 5 * 1024 * 1024)
        throw new Error(
          "Облачный прогресс больше 5 МБ. Используй резервную копию.",
        );
      chunks.push(chunk);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  const joined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }
  const state = JSON.parse(new TextDecoder().decode(joined));
  if (!validState(state))
    throw new Error("Облачный архив содержит неверный формат прогресса");
  return state;
}
