import test from "node:test";
import assert from "node:assert/strict";
import { choiceQuestions } from "../src/data/choices.js";
import { topics } from "../src/data/questions.js";
import {
  choiceSubmission,
  emptyState,
  patchState,
  getRecord,
  mergeStates,
  makeReviewExport,
} from "../src/core.js";
test("72 complete choice questions, four per topic, exactly one stable correct option", () => {
  assert.equal(choiceQuestions.length, 72);
  assert.equal(new Set(choiceQuestions.map((q) => q.id)).size, 72);
  for (const topic of topics)
    assert.equal(choiceQuestions.filter((q) => q.topic === topic.id).length, 4);
  const positions = new Set();
  for (const q of choiceQuestions) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map((o) => o.id)).size, 4);
    assert.equal(new Set(q.options.map((o) => o.text)).size, 4);
    assert.equal(q.options.filter((o) => o.id === q.correctOption).length, 1);
    assert.ok(q.answer.length > 30);
    positions.add(q.options.findIndex((o) => o.id === q.correctOption));
  }
  assert.equal(positions.size, 4);
});
test("choices validate input and schedule both correct and incorrect answers", () => {
  const q = choiceQuestions[0];
  assert.throws(() => choiceSubmission(q, undefined));
  assert.throws(() => choiceSubmission(q, "missing"));
  const correct = choiceSubmission(q, q.correctOption, 1000);
  assert.equal(correct.choiceCorrect, true);
  assert.equal(correct.grade, "know");
  assert.equal(correct.nextReview, 1000 + 7 * 86400000);
  const wrong = choiceSubmission(
    q,
    q.options.find((o) => o.id !== q.correctOption).id,
    2000,
  );
  assert.equal(wrong.choiceCorrect, false);
  assert.equal(wrong.grade, "again");
  assert.equal(wrong.nextReview, 2000 + 86400000);
});
test("choice snapshot exports actual submitted answer after draft changes and merges between devices", () => {
  const q = choiceQuestions[0],
    option = q.options.find((o) => o.id !== q.correctOption);
  let state = patchState(
    emptyState(),
    q.id,
    { selectedOption: option.id, ...choiceSubmission(q, option.id, 1000) },
    "phone",
    1000,
  );
  state = patchState(
    state,
    q.id,
    { selectedOption: q.correctOption },
    "phone",
    2000,
  );
  const merged = mergeStates(emptyState(), state);
  assert.equal(getRecord(merged, q.id).submittedOption, option.id);
  const exported = makeReviewExport(merged, [q]).answers[0];
  assert.equal(exported.selectedOption, option.id);
  assert.equal(exported.response, option.text);
  assert.equal(exported.automaticallyCorrect, false);
  assert.equal(exported.options.length, 4);
  assert.equal(exported.revision, 1000);
});
