import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TopicsPage } from "../src/client/components/TopicsPage.tsx";
import { ResultPage } from "../src/client/components/ResultPage.tsx";
import { useQuiz } from "../src/client/hooks/useQuiz.ts";
import { useTestActions } from "../src/client/hooks/useTestActions.ts";
import { readCompletedTopicTests, readTopicTests, saveCompletedTopicTest, saveTopicTest } from "../topic-test-storage.js";

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};

const topicA = { topic: "A", file: "01-zahalni-polozhennya.json", count: 4 };
const topicB = { topic: "B", file: "02-obov-yazky-i-prava-vodiyiv-mekhanichnykh-transportnykh-zasobiv.json", count: 4 };
const topicC = { topic: "C", file: "03-rukh-transportnykh-zasobiv-iz-spetsialnymy-syhnalamy.json", count: 4 };
const questions = [
  { id: "1", topic: "A", question: "Q1", answers: ["a", "b"], correctAnswer: 0, userAnswer: 0 },
  { id: "2", topic: "A", question: "Q2", answers: ["a", "b"], correctAnswer: 0, userAnswer: 1 },
  { id: "3", topic: "A", question: "Q3", answers: ["a", "b"], correctAnswer: 0 },
  { id: "4", topic: "A", question: "Q4", answers: ["a", "b"], correctAnswer: 0 },
];
const saved = (topic) => ({ mode: "topic", topic, currentIndex: 1, questions });

beforeEach(() => storage.clear());

test("fills cards by answered questions, not correct answers", () => {
  const html = renderToStaticMarkup(createElement(TopicsPage, {
    setView() {}, search: "", setSearch() {}, loading: false, visibleTopics: [topicA, topicB, topicC],
    topicProgress: { [topicB.file.replace(/\.json$/, "")]: { status: "completed", percent: 75 } },
    savedTopicTests: [saved("A")], completedTopicTests: [], loadingTopic: false, requestTopic() {}, resetTopic() { return true; },
  }));
  assert.match(html, /client-topic-card-fill" style="width:50%"/);
  assert.match(html, /client-topic-card-fill" style="width:100%"/);
  assert.match(html, /client-topic-card-fill" style="width:0%"/);
  assert.match(html, /2\/4 відповідей/);
  assert.match(html, /Скинути прогрес теми/);
  assert.match(html, /class="client-topic-card-reset" type="button" disabled="" aria-label="Скинути прогрес теми «C»"/);
});

test("reset removes only the chosen topic and its current resume pointer", () => {
  saveTopicTest(saved("A"));
  saveTopicTest(saved("B"));
  storage.set("roadwise-test-progress", JSON.stringify(saved("A")));
  storage.set("roadwise-history", '[{"mode":"topic"}]');
  storage.set("roadwise-errors", '["wrong"]');
  let clearedTopic;
  let quiz;
  function Hook() {
    quiz = useQuiz({
      view: "topics", setView() {}, topics: [topicA, topicB], review: {},
      topicTests: { clearTopicProgress: (topic) => { clearedTopic = topic; } },
      recordTicketProgress() {}, showError() {}, clearError() {}, checkTargetedSurvey: async () => {},
    });
    return null;
  }
  renderToStaticMarkup(createElement(Hook));
  quiz.resetTopicTest(topicA);
  assert.deepEqual(readTopicTests().map((entry) => entry.topic), ["B"]);
  assert.equal(storage.has("roadwise-test-progress"), false);
  assert.equal(clearedTopic, topicA);
  assert.equal(storage.get("roadwise-history"), '[{"mode":"topic"}]');
  assert.equal(storage.get("roadwise-errors"), '["wrong"]');
});

test("reset leaves another topic's current resume pointer untouched", () => {
  saveTopicTest(saved("A"));
  saveTopicTest(saved("B"));
  storage.set("roadwise-test-progress", JSON.stringify(saved("B")));
  let quiz;
  function Hook() {
    quiz = useQuiz({
      view: "topics", setView() {}, topics: [topicA, topicB], review: {},
      topicTests: { clearTopicProgress() {} }, recordTicketProgress() {},
      showError() {}, clearError() {}, checkTargetedSurvey: async () => {},
    });
    return null;
  }
  renderToStaticMarkup(createElement(Hook));
  quiz.resetTopicTest(topicA);
  assert.equal(JSON.parse(storage.get("roadwise-test-progress")).topic, "B");
  assert.deepEqual(readTopicTests().map((entry) => entry.topic), ["B"]);
});

test("completed cards distinguish the pass threshold and use the actual saved result", () => {
  const html = renderToStaticMarkup(createElement(TopicsPage, {
    setView() {}, search: "", setSearch() {}, loading: false, visibleTopics: [topicA, topicB, topicC],
    topicProgress: {
      [topicA.file.replace(/\.json$/, "")]: { status: "completed", percent: 90 },
      [topicB.file.replace(/\.json$/, "")]: { status: "completed", percent: 89 },
      [topicC.file.replace(/\.json$/, "")]: { status: "completed", percent: 90 },
    },
    savedTopicTests: [], completedTopicTests: [{ topic: "C", questions, result: { correct: 3, total: 4, passed: false, durationMs: null } }],
    loadingTopic: false, requestTopic() {}, resetTopic() { return true; },
  }));
  assert.match(html, /is-completed is-passed[^>]*>.*?Складено · 90%/);
  assert.match(html, /is-completed is-failed[^>]*>.*?Не складено · 89%/);
  assert.match(html, /is-completed is-failed[^>]*>.*?Не складено · 90%/);
});

test("old completed results without answers are not silently replaced", () => {
  let actions;
  let error;
  function Hook() {
    actions = useTestActions({
      setView() {}, availableTopics: [topicA],
      quiz: { history: [], interruptedTest: null, savedTopicTests: [], completedTopicTests: [] },
      review: {}, tickets: {},
      topicTests: {
        topicProgress: { [topicA.file.replace(/\.json$/, "")]: { status: "completed", percent: 90 } },
        prepareTopicTest() { throw new Error("should not start a new test"); },
      },
      showError: (message) => { error = message; }, showTestAttemptLimit() {}, clearError() {},
      setShowCategoryPicker() {}, setCategoryChoice() {}, setRememberCategory() {},
      rememberCategory: false, instructorMode: false,
    });
    return null;
  }
  renderToStaticMarkup(createElement(Hook));
  actions.requestTopic(topicA);
  assert.match(error, /не збереглися/);
  assert.equal(storage.size, 0);
});

test("starting another mode bypasses the resume dialog and preserves progress until a test starts", async () => {
  const interrupted = { mode: "random", topic: null, currentIndex: 1, questions };
  const originalProgress = JSON.stringify(interrupted);
  storage.set("roadwise-test-progress", originalProgress);
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  globalThis.window = { location: { href: "http://localhost/" } };
  const started = [];
  let pickerShown = false;
  let actions;
  let showError;
  function Hook() {
    actions = useTestActions({
      setView() {}, availableTopics: [topicA],
      quiz: {
        interruptedTest: interrupted, savedTopicTests: [], completedTopicTests: [],
        setPendingMode() { throw new Error("resume dialog should not be opened"); },
        beginTest: (mode) => started.push(mode),
      },
      review: { errors: ["1"], savedQuestions: [questions[0]], loadMistakeQuestions: async () => questions },
      tickets: {}, topicTests: {},
      showError: (message) => { showError = message; }, showTestAttemptLimit() {}, clearError() {},
      setShowCategoryPicker: (value) => { pickerShown = value; }, setCategoryChoice() {}, setRememberCategory() {},
      rememberCategory: false, instructorMode: false,
    });
    return null;
  }
  try {
    renderToStaticMarkup(createElement(Hook));
    actions.requestMode("random");
    assert.equal(pickerShown, true);
    assert.equal(storage.get("roadwise-test-progress"), originalProgress);

    actions.requestMode("mistakes");
    await new Promise(setImmediate);
    assert.deepEqual(started, ["mistakes"]);

    globalThis.fetch = async () => ({ ok: true, json: async () => ({ allowed: true, limit: null, remaining: null, message: "" }) });
    actions.requestSavedTest();
    await new Promise(setImmediate);
    assert.deepEqual(started, ["mistakes", "saved"]);

    globalThis.fetch = async (url) => url === "/api/client-error"
      ? { ok: true }
      : { ok: false, status: 500, json: async () => ({ error: "Помилка перевірки" }) };
    actions.requestSavedTest();
    await new Promise(setImmediate);
    assert.equal(showError, "Помилка перевірки");
    assert.equal(storage.get("roadwise-test-progress"), originalProgress);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test("completion persists answers, reopening is read-only, and reset preserves other topics and history", () => {
  const finalQuestions = questions.map((question, index) => index === 3 ? { ...question, userAnswer: 0 } : question);
  const test = { ...saved("A"), currentIndex: 3, questions: finalQuestions };
  saveTopicTest(test);
  saveTopicTest(saved("B"));
  const other = { topic: "C", questions, result: { correct: 1, total: 4, passed: false, durationMs: null } };
  saveCompletedTopicTest(other);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true });
  let quiz;
  let actions;
  let destination;
  const review = { getUpdatedErrors: () => ["2"], setErrors() {}, persistErrors() {} };
  const topicTests = {
    topicProgress: {},
    getCompletedTopicProgress: () => ({}), setTopicProgress() {}, persistTopicProgress() {},
    clearTopicProgress() {}, prepareTopicTest() { throw new Error("should not load questions"); },
  };
  function Hook({ resume }) {
    quiz = useQuiz({
      view: "quiz", setView: (view) => { destination = view; }, topics: [topicA, topicB, topicC],
      review, topicTests, recordTicketProgress() {}, recordLeaderboardScore() {},
      showError() {}, clearError() {}, checkTargetedSurvey: async () => {},
    });
    actions = useTestActions({
      setView() {}, availableTopics: [topicA, topicB, topicC], quiz, review,
      tickets: {}, topicTests, showError() {}, showTestAttemptLimit() {}, clearError() {},
      setShowCategoryPicker() {}, setCategoryChoice() {}, setRememberCategory() {},
      rememberCategory: false, instructorMode: false,
    });
    if (resume && !quiz.selectedTopic) quiz.resumeSavedTest(test);
    return null;
  }
  try {
    renderToStaticMarkup(createElement(Hook, { resume: true }));
    quiz.nextQuestion();
    const completed = readCompletedTopicTests().find((item) => item.topic === "A");
    assert.deepEqual(completed.questions, finalQuestions);
    assert.deepEqual(completed.result, { correct: 2, total: 4, passed: false, durationMs: null });
    assert.deepEqual(readTopicTests().map((item) => item.topic), ["B"]);
    assert.equal(JSON.parse(storage.get("roadwise-history")).length, 1);

    renderToStaticMarkup(createElement(Hook, { resume: false }));
    const before = new Map(storage);
    let reviewed;
    const originalReview = quiz.reviewCompletedTopic;
    quiz.reviewCompletedTopic = (topic, item) => { reviewed = item; originalReview(topic, item); };
    actions.requestTopic(topicA);
    assert.deepEqual(reviewed, completed);
    assert.equal(destination, "result");
    assert.deepEqual(storage, before);

    const markup = renderToStaticMarkup(createElement(ResultPage, {
      result: completed.result, selectedMode: "topic", missedQuestions: [], questions: completed.questions,
      reviewingCompletedTopic: true, selectedTopic: topicA, requestTopic() {}, returnToTopics() {}, requestMode() {},
      selectedTicket: null, selectedCategory: null, requestTicket() {}, errors: [], savedQuestions: [],
      requestSavedTest() {}, openTickets: async () => {}, setView() {}, shareSending: false,
      shareTestResult: async () => {}, shareStatus: "",
    }));
    assert.match(markup, /Q1/);
    assert.match(markup, /Q2/);
    assert.match(markup, /Без відповіді/);
    assert.match(markup, /твоя відповідь/);
    assert.doesNotMatch(markup, /Пройти ще раз/);

    quiz.resetTopicTest(topicA);
    assert.deepEqual(readCompletedTopicTests().map((item) => item.topic), ["C"]);
    assert.deepEqual(readTopicTests().map((item) => item.topic), ["B"]);
    assert.equal(JSON.parse(storage.get("roadwise-history")).length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
