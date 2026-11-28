import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { migrateLegacyTopicTest, readTopicTests, removeTopicTest, saveTopicTest } from "../topic-test-storage.js";

const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: (key) => values.delete(key),
};

const topic = (name, answer) => ({
  mode: "topic",
  topic: name,
  currentIndex: 1,
  questions: [{ id: `${name}-1`, userAnswer: answer }, { id: `${name}-2` }],
});

beforeEach(() => values.clear());

test("keeps independent answers and positions when switching and completing topics", () => {
  saveTopicTest(topic("A", 0));
  saveTopicTest(topic("B", 1));
  saveTopicTest({ ...topic("A", 2), currentIndex: 0 });
  assert.deepEqual(readTopicTests(), [topic("B", 1), { ...topic("A", 2), currentIndex: 0 }]);
  removeTopicTest("A");
  assert.deepEqual(readTopicTests(), [topic("B", 1)]);
});

test("migrates the existing interrupted topic without replacing newer saved progress", () => {
  values.set("roadwise-test-progress", JSON.stringify(topic("A", 0)));
  migrateLegacyTopicTest();
  assert.deepEqual(readTopicTests(), [topic("A", 0)]);
  saveTopicTest(topic("A", 1));
  migrateLegacyTopicTest();
  assert.deepEqual(readTopicTests(), [topic("A", 1)]);
});

test("reopening an unanswered topic makes it the latest, without losing other progress", () => {
  const unanswered = { mode: "topic", topic: "A", currentIndex: 0, questions: [{ id: "A-1" }] };
  saveTopicTest(unanswered);
  saveTopicTest(topic("B", 1));
  saveTopicTest(unanswered);
  assert.deepEqual(readTopicTests().at(-1), unanswered);
  removeTopicTest("A");
  assert.deepEqual(readTopicTests().at(-1), topic("B", 1));
});

test("does not migrate timed tests", () => {
  values.set("roadwise-test-progress", JSON.stringify({ ...topic("A", 0), mode: "random" }));
  migrateLegacyTopicTest();
  assert.deepEqual(readTopicTests(), []);
});

test("rejects invalid stored topics instead of overwriting them", () => {
  values.set("roadwise-topic-tests", JSON.stringify([{ mode: "topic", topic: "A" }]));
  assert.throws(() => saveTopicTest(topic("B", 0)), /Invalid saved topic tests/);
  assert.equal(values.get("roadwise-topic-tests"), '[{"mode":"topic","topic":"A"}]');
});
