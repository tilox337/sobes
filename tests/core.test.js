import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyState,
  validState,
  mergeStates,
  patchState,
  getRecord,
  getActivity,
  getStreak,
  gradePatch,
  dueForReview,
  validateFeedback,
  makeReviewExport,
} from "../src/core.js";
import { theoryQuestions, topics } from "../src/data/questions.js";
import { codingQuestions } from "../src/data/coding.js";
const questions = [...theoryQuestions, ...codingQuestions];
test("300 unique, complete questions across 18 topics", () => {
  assert.equal(questions.length, 300);
  assert.equal(theoryQuestions.length, 270);
  assert.equal(codingQuestions.length, 30);
  assert.equal(new Set(questions.map((q) => q.id)).size, 300);
  for (const q of questions) {
    assert.ok(topics.some((t) => t.id === q.topic));
    for (const field of ["title", "prompt", "answer"])
      assert.ok(
        q[field]?.length > (field === "title" ? 8 : 20),
        `${q.id} ${field}`,
      );
    assert.ok(q.checklist.length === 3);
    if (q.type === "code")
      assert.ok(q.starter && q.solution && q.language && q.examples);
  }
});
test("merges different devices and separate fields, preserving newer content", () => {
  const one = patchState(
    emptyState(),
    "js-01",
    { text: "desktop", bookmarked: true },
    "A",
    100,
  );
  let two = patchState(emptyState(), "sql-01", { text: "phone" }, "B", 110);
  two = patchState(two, "js-01", { text: "newer phone" }, "B", 120);
  const result = mergeStates(one, two);
  assert.deepEqual(getRecord(result, "js-01"), {
    text: "newer phone",
    bookmarked: true,
  });
  assert.equal(getRecord(result, "sql-01").text, "phone");
  assert.deepEqual(mergeStates(one, two), mergeStates(two, one));
  assert.deepEqual(mergeStates(result, result), result);
});
test("deterministic ties and monotonic timestamps after clock rollback", () => {
  const one = patchState(emptyState(), "q", { text: "a" }, "A", 100);
  const two = patchState(emptyState(), "q", { text: "b" }, "B", 100);
  assert.equal(getRecord(mergeStates(one, two), "q").text, "b");
  const next = patchState(two, "q", { text: "edited" }, "B", 50);
  assert.equal(next.records.q.text.at, 101);
});
test("rejects unrelated bins and prototype injection before merge", () => {
  assert.equal(validState({ foo: "bar" }), false);
  const malicious = JSON.parse(
    '{"app":"sobes","version":1,"records":{"__proto__":{"polluted":{"value":true,"at":1,"device":"x"}}}}',
  );
  assert.equal(validState(malicious), false);
  assert.throws(() => mergeStates(emptyState(), malicious));
  assert.equal({}.polluted, undefined);
});
test("activity deduplicates a question per day and streak allows today not yet started", () => {
  let s = patchState(
    emptyState(),
    "activity:2026-12-01:js-01",
    { completed: true },
    "A",
  );
  s = patchState(s, "activity:2026-11-30:js-01", { completed: true }, "A");
  s = patchState(s, "activity:2026-12-01:js-01", { completed: true }, "B");
  const activity = getActivity(s);
  assert.equal(activity["2026-12-01"], 1);
  assert.equal(getStreak(activity, new Date(2026, 11, 1)), 2);
  assert.equal(getStreak(activity, new Date(2026, 11, 2)), 2);
  assert.equal(getStreak(activity, new Date(2026, 11, 3)), 0);
});
test("review scheduling and ungraded answers", () => {
  const patch = gradePatch("partial", 1000);
  assert.equal(patch.nextReview, 1000 + 3 * 86400000);
  assert.equal(dueForReview({ submittedAt: 1000 }), true);
  assert.equal(dueForReview({ submittedAt: 1000, ...patch }, 1001), false);
  assert.equal(
    dueForReview({ submittedAt: 1000, ...patch }, patch.nextReview),
    true,
  );
  assert.equal(dueForReview({ skipped: true }), false);
});
test("feedback contract rejects unknown ids, duplicates and missing revision", () => {
  const entry = {
    id: questions[0].id,
    revision: 123,
    grade: "partial",
    feedback: "Explain more",
  };
  const payload = { format: "sobes-feedback", version: 1, reviews: [entry] };
  assert.equal(validateFeedback(payload, questions).length, 1);
  for (const reviews of [
    [{ ...entry, id: "missing" }],
    [entry, entry],
    [{ ...entry, grade: "great" }],
    [{ ...entry, revision: undefined }],
  ])
    assert.throws(() => validateFeedback({ ...payload, reviews }, questions));
});
test("review export carries revision and answers but no connection secrets", () => {
  const s = patchState(
    emptyState(),
    questions[0].id,
    { text: "My answer", submittedAt: 123, referenceViewed: true },
    "A",
  );
  const out = makeReviewExport(s, questions);
  assert.equal(out.answers.length, 1);
  assert.equal(out.answers[0].revision, 123);
  assert.equal(out.answers[0].response, "My answer");
  assert.equal(out.answers[0].referenceViewed, true);
  assert.ok(!JSON.stringify(out).includes("master-key"));
});
test("review export uses the submitted snapshot after the draft changes", () => {
  let s = patchState(
    emptyState(),
    questions[0].id,
    {
      text: "original",
      submittedText: "original",
      submittedCode: "",
      submittedAt: 100,
    },
    "A",
    100,
  );
  s = patchState(s, questions[0].id, { text: "unfinished edits" }, "A", 200);
  const out = makeReviewExport(s, questions);
  assert.equal(out.answers[0].response, "original");
  assert.equal(out.answers[0].revision, 100);
});
