export const APP = "sobes";
export const VERSION = 1;
export const emptyState = () => ({ app: APP, version: VERSION, records: {} });
export function validState(value) {
  return (
    value?.app === APP &&
    value.version === VERSION &&
    value.records &&
    typeof value.records === "object" &&
    !Array.isArray(value.records) &&
    Object.entries(value.records).every(
      ([key, fields]) =>
        !["__proto__", "constructor", "prototype"].includes(key) &&
        key.length < 200 &&
        fields &&
        typeof fields === "object" &&
        !Array.isArray(fields) &&
        Object.entries(fields).every(
          ([field, cell]) =>
            !["__proto__", "constructor", "prototype"].includes(field) &&
            cell &&
            Number.isFinite(cell.at) &&
            typeof cell.device === "string" &&
            Object.hasOwn(cell, "value"),
        ),
    )
  );
}
const newer = (a, b) =>
  !a || b.at > a.at || (a.at === b.at && b.device > a.device);
export function mergeStates(left, right) {
  if (!validState(left) || !validState(right))
    throw new Error("Неверный формат прогресса");
  const records = structuredClone(left.records);
  for (const [id, fields] of Object.entries(right.records)) {
    const target = (records[id] ??= {});
    for (const [field, cell] of Object.entries(fields))
      if (newer(target[field], cell)) target[field] = structuredClone(cell);
  }
  return { app: APP, version: VERSION, records };
}
export function getRecord(state, id) {
  return Object.fromEntries(
    Object.entries(state.records[id] ?? {}).map(([key, cell]) => [
      key,
      cell.value,
    ]),
  );
}
export function patchState(state, id, patch, device, at = Date.now()) {
  const fields = { ...(state.records[id] ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    const previous = fields[key]?.at ?? 0;
    fields[key] = { value, at: Math.max(at, previous + 1), device };
  }
  return { ...state, records: { ...state.records, [id]: fields } };
}
export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function getActivity(state) {
  const activity = {};
  for (const id of Object.keys(state.records))
    if (id.startsWith("activity:")) {
      const data = getRecord(state, id);
      if (data.completed) {
        const day = id.split(":")[1];
        activity[day] = (activity[day] ?? 0) + 1;
      }
    }
  return activity;
}
export function getStreak(activity, today = new Date()) {
  const date = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    12,
  );
  if (!activity[dateKey(date)]) date.setDate(date.getDate() - 1);
  let count = 0;
  while (activity[dateKey(date)]) {
    count++;
    date.setDate(date.getDate() - 1);
  }
  return count;
}
export function questionStatus(answer) {
  return answer.submittedAt ? "answered" : answer.skipped ? "skipped" : "new";
}
export function dueForReview(answer, now = Date.now()) {
  return Boolean(
    answer.submittedAt && (!answer.grade || (answer.nextReview ?? 0) <= now),
  );
}
export const intervals = { again: 1, partial: 3, know: 7 };
export function gradePatch(grade, now = Date.now()) {
  if (!Object.hasOwn(intervals, grade)) throw new Error("Неизвестная оценка");
  return {
    grade,
    gradedAt: now,
    nextReview: now + intervals[grade] * 86400000,
  };
}
export function choiceSubmission(question, optionId, now = Date.now()) {
  if (question.type !== "choice")
    throw new Error("Вопрос не содержит вариантов");
  const option = question.options.find((o) => o.id === optionId);
  if (!option) throw new Error("Сначала выбери вариант ответа");
  const correct = optionId === question.correctOption;
  return {
    submittedAt: now,
    submittedOption: optionId,
    submittedText: option.text,
    submittedCode: "",
    choiceCorrect: correct,
    assessment: "automatic-choice",
    referenceViewedAfterSubmission: true,
    ...gradePatch(correct ? "know" : "again", now),
    referenceViewed: true,
    skipped: false,
    feedback: null,
  };
}
export function makeReviewExport(state, questions) {
  const answers = questions
    .filter((q) => getRecord(state, q.id).submittedAt)
    .map((q) => {
      const a = getRecord(state, q.id);
      return {
        id: q.id,
        topic: q.topic,
        level: q.level,
        question: q.title,
        task: q.prompt,
        type: q.type,
        language: q.language,
        response: a.submittedText ?? a.text ?? "",
        code: a.submittedCode ?? a.code ?? "",
        referenceViewed: Boolean(a.referenceViewed),
        selfGrade: q.type === "choice" ? null : (a.grade ?? null),
        revision: a.submittedAt,
        reference: q.answer,
        solution: q.solution,
        ...(q.type === "choice"
          ? {
              options: q.options,
              selectedOption: a.submittedOption ?? null,
              correctOption: q.correctOption,
              automaticallyCorrect: a.submittedOption === q.correctOption,
              assessment: "automatic-choice",
            }
          : {}),
      };
    });
  return {
    format: "sobes-review",
    version: 1,
    exportedAt: new Date().toISOString(),
    instructions:
      'Проверь ответы на русском. Оцени корректность, объяснение, примеры и сложность. Не считай самооценку доказательством. Верни JSON {"format":"sobes-feedback","version":1,"reviews":[{"id":"ID","revision":ЧИСЛО_ИЗ_ЭКСПОРТА,"grade":"again|partial|know","feedback":"разбор и что повторить"}]}. Сохраняй revision. Не выдавай факт просмотра эталона за самостоятельное знание.',
    answers,
  };
}
export function validateFeedback(value, questions) {
  if (
    value?.format !== "sobes-feedback" ||
    value.version !== 1 ||
    !Array.isArray(value.reviews)
  )
    throw new Error("Ожидается JSON sobes-feedback версии 1");
  const ids = new Set(questions.map((q) => q.id));
  const seen = new Set();
  for (const review of value.reviews) {
    if (
      !ids.has(review.id) ||
      seen.has(review.id) ||
      !Object.hasOwn(intervals, review.grade) ||
      typeof review.feedback !== "string" ||
      review.feedback.length > 20000 ||
      !Number.isFinite(review.revision)
    )
      throw new Error(
        "В проверке есть неизвестный ID, повтор, неверная оценка или отсутствует revision",
      );
    seen.add(review.id);
  }
  return value.reviews;
}
