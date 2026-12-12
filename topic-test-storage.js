import { setUserStorageItem } from "./user-storage.js";

/** @typedef {import("./src/client/types").SavedTopicTest} SavedTopicTest */
/** @typedef {import("./src/client/types").CompletedTopicTest} CompletedTopicTest */

const TOPIC_TESTS_KEY = "roadwise-topic-tests";
const CURRENT_TEST_KEY = "roadwise-test-progress";
const COMPLETED_TOPIC_TESTS_KEY = "roadwise-completed-topic-tests";

/** @returns {CompletedTopicTest[]} */
export function readCompletedTopicTests() {
  const tests = JSON.parse(localStorage.getItem(COMPLETED_TOPIC_TESTS_KEY) || "[]");
  if (!Array.isArray(tests) || tests.some((test) =>
    !test || typeof test.topic !== "string" || !Array.isArray(test.questions) ||
    !test.questions.length || !test.result || typeof test.result.passed !== "boolean" ||
    !Number.isInteger(test.result.correct) || test.result.total !== test.questions.length
  )) {
    throw new Error("Invalid completed topic tests");
  }
  return tests;
}

/** @param {CompletedTopicTest} test */
export function saveCompletedTopicTest(test) {
  const tests = readCompletedTopicTests().filter((item) => item.topic !== test.topic);
  tests.push(test);
  setUserStorageItem(COMPLETED_TOPIC_TESTS_KEY, JSON.stringify(tests));
}

/** @param {string} topic */
export function removeCompletedTopicTest(topic) {
  setUserStorageItem(COMPLETED_TOPIC_TESTS_KEY, JSON.stringify(readCompletedTopicTests().filter((test) => test.topic !== topic)));
}

/** @returns {SavedTopicTest[]} */
export function readTopicTests() {
  const tests = JSON.parse(localStorage.getItem(TOPIC_TESTS_KEY) || "[]");
  if (!Array.isArray(tests) || tests.some((test) =>
    !test || test.mode !== "topic" || typeof test.topic !== "string" ||
    !Number.isInteger(test.currentIndex) || !Array.isArray(test.questions) || !test.questions.length
  )) {
    throw new Error("Invalid saved topic tests");
  }
  return tests;
}

/** @param {SavedTopicTest} test */
export function saveTopicTest(test) {
  const tests = readTopicTests().filter((item) => item.topic !== test.topic);
  tests.push({ mode: "topic", topic: test.topic, currentIndex: test.currentIndex, questions: test.questions });
  setUserStorageItem(TOPIC_TESTS_KEY, JSON.stringify(tests));
}

/** @param {string} topic */
export function removeTopicTest(topic) {
  setUserStorageItem(TOPIC_TESTS_KEY, JSON.stringify(readTopicTests().filter((test) => test.topic !== topic)));
}

export function migrateLegacyTopicTest() {
  const current = JSON.parse(localStorage.getItem(CURRENT_TEST_KEY) || "null");
  if (
    current?.mode === "topic" && typeof current.topic === "string" &&
    Number.isInteger(current.currentIndex) && Array.isArray(current.questions) && current.questions.length &&
    !readTopicTests().some((test) => test.topic === current.topic)
  ) {
    saveTopicTest(current);
  }
}
