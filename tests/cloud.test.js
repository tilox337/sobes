import test from "node:test";
import assert from "node:assert/strict";
import { encodeCloud, decodeCloud } from "../src/cloud.js";
import { emptyState, patchState } from "../src/core.js";
test("small and unrelated bins are unchanged", async () => {
  const small = emptyState();
  assert.deepEqual(await encodeCloud(small), small);
  assert.deepEqual(await decodeCloud({ hello: "world" }), { hello: "world" });
});
test("300 Cyrillic answers compress and roundtrip without losing code or stamps", async () => {
  let state = emptyState();
  for (let i = 0; i < 300; i++)
    state = patchState(
      state,
      `q-${i}`,
      {
        text:
          `Ответ ${i}: ` +
          "Пример объяснения алгоритма и его ограничений. ".repeat(15),
        code: "function solve() { return 42; }",
        grade: "partial",
        submittedAt: 10000 + i,
      },
      "phone",
      10000 + i,
    );
  const compressed = await encodeCloud(state);
  assert.equal(compressed.encoding, "gzip-base64");
  assert.ok(JSON.stringify(compressed).length < 100000);
  assert.deepEqual(await decodeCloud(compressed), state);
});
test("malformed compressed progress is rejected", async () => {
  await assert.rejects(() =>
    decodeCloud({
      app: "sobes",
      version: 1,
      encoding: "gzip-base64",
      data: "not a gzip",
    }),
  );
});
