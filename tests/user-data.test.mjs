import assert from "node:assert/strict";
import { test } from "node:test";
import { isUserStorageKey, mergeUserStorage, validateUserStorageSnapshot } from "../user-data.mjs";

test("accepts only Roadwise browser-storage keys and raw string values", () => {
  assert.equal(isUserStorageKey("roadwise-history"), true);
  assert.equal(isUserStorageKey("roadwise_visited"), true);
  assert.equal(isUserStorageKey("other-site-history"), false);
  assert.equal(isUserStorageKey("roadwise-sync-account"), false);
  assert.deepEqual(validateUserStorageSnapshot({ "roadwise-answer-mode": "instant" }), {
    "roadwise-answer-mode": "instant"
  });
  assert.throws(() => validateUserStorageSnapshot({ "roadwise-history": [] }), /Некоректний ключ або значення/);
});

test("merges histories and saved questions without duplicating matching entries", () => {
  const remoteHistory = { date: "2026-01-01T10:00:00.000Z", mode: "topic", topic: "Rules", correct: 4 };
  const localHistory = { date: "2026-01-02T10:00:00.000Z", mode: "topic", topic: "Rules", correct: 5 };
  const remoteSaved = { id: "q-1", question: "Question", savedAt: "2026-01-01T10:00:00.000Z" };
  const localSaved = { id: "q-2", question: "Another", savedAt: "2026-01-02T10:00:00.000Z" };

  const merged = mergeUserStorage(
    {
      "roadwise-history": JSON.stringify([remoteHistory]),
      "roadwise-saved": JSON.stringify([remoteSaved])
    },
    {
      "roadwise-history": JSON.stringify([remoteHistory, localHistory]),
      "roadwise-saved": JSON.stringify([localSaved])
    }
  );

  assert.deepEqual(JSON.parse(merged["roadwise-history"]), [remoteHistory, localHistory]);
  assert.deepEqual(JSON.parse(merged["roadwise-saved"]), [remoteSaved, localSaved]);
});

test("keeps the latest topic progress and preserves conflicting interrupted tests", () => {
  const remoteTest = { mode: "random", category: "b", currentIndex: 2, questions: [{ id: "q-1" }] };
  const localTest = { mode: "ticket", ticket: 4, category: "b", currentIndex: 1, questions: [{ id: "q-2" }] };
  const merged = mergeUserStorage(
    {
      "roadwise-topic-progress": JSON.stringify({
        Rules: { status: "completed", completedAt: "2026-01-03T00:00:00.000Z", percent: 90 }
      }),
      "roadwise-test-progress": JSON.stringify(remoteTest)
    },
    {
      "roadwise-topic-progress": JSON.stringify({
        Rules: { status: "started" }
      }),
      "roadwise-test-progress": JSON.stringify(localTest)
    }
  );

  assert.deepEqual(JSON.parse(merged["roadwise-topic-progress"]).Rules, {
    status: "completed",
    completedAt: "2026-01-03T00:00:00.000Z",
    percent: 90
  });
  assert.deepEqual(JSON.parse(merged["roadwise-test-progress"]), localTest);
  assert.deepEqual(JSON.parse(merged["roadwise-test-progress-alternates"]), [remoteTest]);
});

test("preserves non-JSON localStorage values exactly", () => {
  assert.equal(mergeUserStorage(
    { "roadwise-answer-mode": "check" },
    { "roadwise-answer-mode": "instant" }
  )["roadwise-answer-mode"], "instant");
});
