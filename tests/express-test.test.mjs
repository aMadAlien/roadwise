import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseQuestions, eligibleTickets, hasStartedExpressTest, loadExpressQuestions } from "../express-test.js";
import examples from "../express-questions.json" with { type: "json" };

test("selects only tickets with at least 90% correct, including legacy progress", () => {
  const progress = {
    b: { 1: { correct: 18, mistakes: 2 }, 2: { correct: 17, mistakes: 3 } },
    "a:3": { correct: 9, mistakes: 1 },
    "a:4": { correct: 0, mistakes: 0 },
    "invalid:5": { correct: 20, mistakes: 0 }
  };
  assert.deepEqual(eligibleTickets(progress), [{ category: "b", number: 1 }, { category: "a", number: 3 }]);
});

test("selects five unique valid questions without carrying previous answers", () => {
  const questions = [...examples, { ...examples[0], userAnswer: 1 }, { ...examples[1], id: "invalid", correctAnswer: null }];
  const chosen = chooseQuestions(questions, () => 0);
  assert.equal(chosen.length, 5);
  assert.equal(new Set(chosen.map((question) => question.id)).size, 5);
  assert.ok(chosen.every((question) => question.userAnswer === undefined));
  assert.notDeepEqual(chosen.map((question) => question.id), examples.map((question) => question.id));
});

test("the first express test uses examples even when passed topics and tickets exist", async () => {
  const sources = {
    getTopics: () => { throw new Error("First attempt must not consult progress"); },
    getTicketProgress: () => { throw new Error("First attempt must not consult progress"); },
    loadTopicQuestions: () => { throw new Error("Unexpected topic load"); },
    loadTicket: () => { throw new Error("Unexpected ticket load"); }
  };
  const questions = await loadExpressQuestions(false, sources, async () => ({
    ok: true, json: async () => examples
  }));
  assert.deepEqual(questions, examples);
  assert.deepEqual(new Set(chooseQuestions(questions).map((question) => question.id)), new Set(examples.map((question) => question.id)));
});

test("later express tests use passed topics and tickets, or examples if none exist", async () => {
  const topic = { topic: "Тема" };
  const sources = {
    getTopics: () => [topic],
    getTicketProgress: () => ({ b: { 1: { correct: 18, mistakes: 2 }, 2: { correct: 17, mistakes: 3 } } }),
    loadTopicQuestions: async (item) => [item.topic],
    loadTicket: async (category, number) => [`${category}:${number}`]
  };
  const fetchExamples = async () => ({ ok: true, json: async () => examples });
  assert.deepEqual(await loadExpressQuestions(true, sources, fetchExamples), ["Тема", "b:1"]);
  assert.deepEqual(await loadExpressQuestions(true, {
    ...sources, getTopics: () => [], getTicketProgress: () => ({})
  }, fetchExamples), examples);
});

test("recognizes earlier express attempts without treating a refusal as an attempt", () => {
  assert.equal(hasStartedExpressTest({ declined: true, suppressedAt: Date.now() }), false);
  assert.equal(hasStartedExpressTest({ hasStarted: true }), true);
  assert.equal(hasStartedExpressTest({ active: {} }), true);
  assert.equal(hasStartedExpressTest({ pending: {} }), true);
  assert.equal(hasStartedExpressTest({ result: 0 }), true);
});
