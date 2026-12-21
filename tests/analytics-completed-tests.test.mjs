import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("completed tests are recorded per visitor and leaderboard scores are saved once with the configured rules", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "roadwise-completed-tests-"));
  let server;
  try {
    await Promise.all(["server.mjs", "available-topics.js", "user-data.mjs", "package.json"].map((file) => copyFile(path.join(root, file), path.join(directory, file))));
    const telegramMockPath = path.join(directory, "telegram-mock.mjs");
    await writeFile(telegramMockPath, [
      "const originalFetch = globalThis.fetch;",
      "globalThis.fetch = async (url, options) => {",
      "  if (String(url).endsWith('/sendMessage')) {",
      "    const text = JSON.parse(options.body).text;",
      "    process.stdout.write(`TELEGRAM_MOCK:${JSON.stringify(text)}\\n`);",
      "    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });",
      "  }",
      "  return originalFetch(url, options);",
      "};"
    ].join("\n"));
    const firstId = "0123456789abcdef0123456789abcdef";
    const secondId = "11111111111111111111111111111111";
    const dailyVisitorId = "33333333333333333333333333333333";
    const streakId = "44444444444444444444444444444444";
    const brokenStreakId = "55555555555555555555555555555555";
    const staleLimitId = "66666666666666666666666666666666";
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    const retainedTime = new Date(Date.now() - 364 * 86_400_000).toISOString();
    const expiredTime = new Date(Date.now() - 366 * 86_400_000).toISOString();
    await writeFile(path.join(directory, "analytics.json"), JSON.stringify({
      visitors: { [firstId]: {
        firstSeen: "2020-01-01T00:00:00Z", lastSeen: "2020-01-01T00:00:00Z",
        visits: 1, testStarts: 0, testsCompleted: 0, questionsAnswered: 0,
        completedTests: [
          { completedAt: expiredTime, mode: "random", topic: null, category: "a", ticket: null },
          { completedAt: retainedTime, mode: "random", topic: null, category: "a", ticket: null }
        ]
      }, [streakId]: {
        firstSeen: "2020-01-01T00:00:00Z", lastSeen: "2020-01-01T00:00:00Z",
        visits: 1, testStarts: 0, testsCompleted: 0, questionsAnswered: 0, points: 10,
        lastDailyRewardDate: yesterday, dailyRewardStreak: 3
      }, [brokenStreakId]: {
        firstSeen: "2020-01-01T00:00:00Z", lastSeen: "2020-01-01T00:00:00Z",
        visits: 1, testStarts: 0, testsCompleted: 0, questionsAnswered: 0, points: 4,
        lastDailyRewardDate: twoDaysAgo, dailyRewardStreak: 8
      }, [staleLimitId]: {
        firstSeen: "2020-01-01T00:00:00Z", lastSeen: "2020-01-01T00:00:00Z",
        visits: 1, testStarts: 0, testsCompleted: 0, questionsAnswered: 0,
        scoredTests: [{
          completionId: "00000000-0000-4000-8000-000000000099", mode: "ticket",
          category: "b", ticket: 7, completedAt: new Date(Date.now() - 24 * 60 * 60 * 1000 - 1000).toISOString()
        }]
      } }
    }));
    const listener = createServer();
    listener.listen(0, "127.0.0.1");
    await once(listener, "listening");
    const port = listener.address().port;
    await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
    const base = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["--import", pathToFileURL(telegramMockPath).href, "server.mjs"], {
      cwd: directory,
      env: { ...process.env, PORT: String(port), DATABASE_URL: "", ANALYTICS_KEY: "test-key", TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "test-chat", TELEGRAM_WEBHOOK_URL: "", TELEGRAM_WEBHOOK_SECRET: "" },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    server.stdout.on("data", (chunk) => { output += chunk; });
    server.stderr.on("data", (chunk) => { output += chunk; });
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (server.exitCode !== null) throw new Error(`Server exited: ${output}`);
      try {
        const response = await fetch(`${base}/api/analytics`, { headers: { "x-analytics-key": "test-key" } });
        if (response.ok) { ready = true; break; }
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    assert.ok(ready, `Server failed to start: ${output}`);
    assert.equal((await fetch(`${base}/analytics.json`)).status, 404);
    assert.equal((await fetch(`${base}/api/analytics`)).status, 401);
    const dailyLeaderboard = (id) => fetch(`${base}/api/leaderboard?dailyCheckIn=1`, { headers: { Cookie: `roadwise_visitor=${id}` } });
    const legacyLeaderboard = await (await fetch(`${base}/api/leaderboard`, {
      headers: { Cookie: `roadwise_visitor=${dailyVisitorId}` }
    })).json();
    assert.equal("dailyReward" in legacyLeaderboard, false);
    assert.equal(legacyLeaderboard.profile.points, 0);
    const firstDailyReward = await (await dailyLeaderboard(dailyVisitorId)).json();
    assert.equal(firstDailyReward.dailyReward, 1);
    assert.equal(firstDailyReward.profile.points, 1);
    const repeatedDailyVisit = await (await dailyLeaderboard(dailyVisitorId)).json();
    assert.equal(repeatedDailyVisit.dailyReward, 0);
    assert.equal(repeatedDailyVisit.profile.points, 1);
    const continuedStreak = await (await dailyLeaderboard(streakId)).json();
    assert.equal(continuedStreak.dailyReward, 2);
    assert.equal(continuedStreak.profile.points, 12);
    const restartedStreak = await (await dailyLeaderboard(brokenStreakId)).json();
    assert.equal(restartedStreak.dailyReward, 1);
    assert.equal(restartedStreak.profile.points, 5);
    const post = (id, payload) => fetch(`${base}/api/analytics/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `roadwise_visitor=${id}` },
      body: JSON.stringify(payload)
    });
    const leaderboardPost = (id, endpoint, payload) => fetch(`${base}/api/leaderboard/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `roadwise_visitor=${id}` },
      body: JSON.stringify(payload)
    });
    const eligibility = (id, params) => fetch(`${base}/api/test-eligibility?${new URLSearchParams(params)}`, {
      headers: { Cookie: `roadwise_visitor=${id}` }
    });
    assert.equal((await eligibility(staleLimitId, { mode: "ticket", category: "b", ticket: "7" })).status, 200);
    assert.equal((await (await eligibility(staleLimitId, { mode: "ticket", category: "b", ticket: "7" })).json()).allowed, true);
    const events = [
      [firstId, { event: "test_started", mode: "topic", topic: "Правила руху", total: 10 }],
      [firstId, { event: "test_completed", mode: "topic", topic: "Правила руху", total: 10, correct: 7 }],
      [firstId, { event: "test_completed", mode: "ticket", category: "b", ticket: 5, total: 20, correct: 18 }],
      [secondId, { event: "test_completed", mode: "random", category: "instructor", total: 60, correct: 50 }],
      [secondId, { event: "test_completed", mode: "mistakes", total: 4, correct: 4 }]
    ];
    for (const [id, payload] of events) assert.equal((await post(id, payload)).status, 204);
    assert.equal((await post(firstId, { event: "test_completed", mode: "ticket", category: "invalid", ticket: 1 })).status, 400);
    assert.equal((await leaderboardPost(firstId, "name", { name: "   " })).status, 400);
    assert.equal((await leaderboardPost(firstId, "name", { name: "Ім’я, яке довше за тридцять символів" })).status, 400);
    const firstNameResponse = await leaderboardPost(firstId, "name", { name: "Перший" });
    assert.equal(firstNameResponse.status, 200);
    const firstName = await firstNameResponse.json();
    assert.equal(firstName.welcomeBonus, 5);
    assert.equal(firstName.profile.points, 5);
    const renamedResponse = await leaderboardPost(firstId, "name", { name: "Перейменований" });
    const renamedProfile = await renamedResponse.json();
    assert.equal(renamedResponse.status, 200);
    assert.equal(renamedProfile.welcomeBonus, 0);
    assert.equal(renamedProfile.profile.points, 5);
    const secondNameResponse = await leaderboardPost(secondId, "name", { name: "Другий" });
    assert.equal(secondNameResponse.status, 200);
    assert.equal((await secondNameResponse.json()).welcomeBonus, 5);
    assert.equal((await post(firstId, { event: "site_rating", rating: 5 })).status, 204);
    const feedbackResponse = await fetch(`${base}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `roadwise_visitor=${firstId}` },
      body: JSON.stringify({ message: "Тестове повідомлення", contact: "" })
    });
    assert.equal(feedbackResponse.status, 200);
    const questionReportResponse = await fetch(`${base}/api/report-question`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `roadwise_visitor=${firstId}` },
      body: JSON.stringify({
        message: "Тестове повідомлення про питання",
        question: { id: "question-1", topic: "Тема", text: "Текст питання", selectedAnswer: "Відповідь" }
      })
    });
    assert.equal(questionReportResponse.status, 200);
    const score = (id, completionId, mode, correct, total, details = {}) =>
      leaderboardPost(id, "score", { completionId, mode, correct, total, ...details });
    const completionIds = Array.from({ length: 40 }, (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`);
    const awardedScores = [
      [completionIds[0], "random", 20, 20, 7],
      [completionIds[1], "random", 18, 20, 5],
      [completionIds[2], "random", 14, 20, 3],
      [completionIds[3], "random", 13, 20, 0],
      [completionIds[4], "topic", 7, 10, 1, { topic: "Надання переваги" }],
      [completionIds[5], "topic", 6, 10, 0, { topic: "Надання переваги" }],
      [completionIds[6], "ticket", 18, 20, 3, { category: "b", ticket: 5 }]
    ];
    for (const [completionId, mode, correct, total, expectedPoints, details] of awardedScores) {
      const response = await score(firstId, completionId, mode, correct, total, details);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).awardedPoints, expectedPoints);
    }
    const duplicateScore = await score(firstId, completionIds[0], "random", 20, 20);
    assert.deepEqual(await duplicateScore.json(), { awardedPoints: 0, points: 24, duplicate: true });
    const topicLimit = await (await eligibility(firstId, { mode: "topic", topic: "Надання переваги" })).json();
    assert.deepEqual(topicLimit, {
      allowed: false,
      limit: 2,
      remaining: 0,
      message: "Забагато спроб на сьогодні. Спробуй іншу тему."
    });
    assert.equal((await score(firstId, completionIds[7], "topic", 10, 10, { topic: "Надання переваги" })).status, 429);
    assert.equal((await score(firstId, "00000000-0000-4000-8000-000000000008", "mistakes", 20, 20)).status, 400);
    assert.equal((await score(secondId, "00000000-0000-4000-8000-000000000009", "random", 54, 60)).status, 200);

    const ticketLimitId = "77777777777777777777777777777777";
    for (const [index, correct, expectedPoints] of [[0, 20, 5], [1, 18, 3], [2, 14, 2]]) {
      const response = await score(ticketLimitId, completionIds[10 + index], "ticket", correct, 20, { category: "b", ticket: 4 });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).awardedPoints, expectedPoints);
    }
    const ticketLimit = await (await eligibility(ticketLimitId, { mode: "ticket", category: "b", ticket: "4" })).json();
    assert.equal(ticketLimit.allowed, false);
    assert.equal(ticketLimit.limit, 3);
    assert.equal((await score(ticketLimitId, completionIds[13], "ticket", 20, 20, { category: "b", ticket: 4 })).status, 429);

    for (const [index, total, expectedLimit] of [[0, 49, 2], [1, 50, 5], [2, 75, 5], [3, 76, 5], [4, 100, 5], [5, 101, null], [6, 100001, null]]) {
      const id = (index + 8).toString(16).padStart(32, "0");
      const savedEligibility = await (await eligibility(id, { mode: "saved", total: String(total) })).json();
      assert.equal(savedEligibility.limit, expectedLimit);
      assert.equal(savedEligibility.allowed, true);
    }
    const savedLimitId = "88888888888888888888888888888888";
    for (let index = 0; index < 2; index += 1) {
      const response = await score(savedLimitId, completionIds[20 + index], "saved", 49, 49);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).awardedPoints, 0);
    }
    const savedLimit = await (await eligibility(savedLimitId, { mode: "saved", total: "49" })).json();
    assert.equal(savedLimit.allowed, false);
    assert.equal((await score(savedLimitId, completionIds[22], "saved", 49, 49)).status, 429);

    for (let index = 0; index < 9; index += 1) {
      const id = (index + 3).toString(16).padStart(32, "0");
      assert.equal((await leaderboardPost(id, "name", { name: `Учасник ${index + 1}` })).status, 200);
    }
    const leaderboardResponse = await dailyLeaderboard(firstId);
    const leaderboard = await leaderboardResponse.json();
    assert.deepEqual(leaderboard.profile, { name: "Перейменований", points: 25, rank: 1, telegramAuthenticated: false });
    assert.equal(leaderboard.dailyReward, 1);
    assert.equal(leaderboard.leaders.length, 10);
    assert.deepEqual(leaderboard.leaders.slice(0, 2), [
      { name: "Перейменований", points: 25, telegramAuthenticated: false },
      { name: "Другий", points: 10, telegramAuthenticated: false }
    ]);
    const outsiderId = (11).toString(16).padStart(32, "0");
    const outsiderResponse = await fetch(`${base}/api/leaderboard`, { headers: { Cookie: `roadwise_visitor=${outsiderId}` } });
    assert.equal((await outsiderResponse.json()).profile.rank, 11);
    assert.equal((await post(firstId, { event: "page_view" })).status, 204);
    assert.equal((await post(secondId, { event: "page_view" })).status, 204);
    const data = await (await fetch(`${base}/api/analytics`, { headers: { "x-analytics-key": "test-key" } })).json();
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(data.daily[today].uniqueVisitors, 2);
    assert.equal(data.daily[today].repeatVisitors, 1);
    assert.equal(data.telegramUserCount, null);
    const first = data.visitors.find((visitor) => visitor.id === firstId);
    const second = data.visitors.find((visitor) => visitor.id === secondId);
    assert.deepEqual(first.completedTests.map(({ mode, topic, category, ticket }) => ({ mode, topic, category, ticket })), [
      { mode: "random", topic: null, category: "a", ticket: null },
      { mode: "topic", topic: "Правила руху", category: null, ticket: null },
      { mode: "ticket", topic: null, category: "b", ticket: 5 }
    ]);
    assert.deepEqual(second.completedTests.map(({ mode, category }) => ({ mode, category })), [
      { mode: "random", category: "instructor" }, { mode: "mistakes", category: null }
    ]);
    assert.ok(first.completedTests.every((item) => Number.isFinite(Date.parse(item.completedAt))));
    const saved = JSON.parse(await readFile(path.join(directory, "analytics.json"), "utf8"));
    assert.equal(saved.visitors[firstId].completedTests.length, 3);
    assert.equal(saved.visitors[secondId].completedTests.length, 2);
    assert.equal(saved.visitors[firstId].name, "Перейменований");
    assert.equal(saved.visitors[firstId].points, 25);
    assert.equal(saved.visitors[firstId].scoredTests.length, 7);
    assert.equal(saved.visitors[streakId].dailyRewardStreak, 4);
    assert.equal(saved.visitors[brokenStreakId].dailyRewardStreak, 1);
    const telegramMessages = [...output.matchAll(/^TELEGRAM_MOCK:(.+)$/gm)].map(([, message]) => JSON.parse(message));
    const firstNameNotifications = telegramMessages.filter((message) =>
      message.includes("Користувач додав ім’я до рейтингу Roadwise") && message.includes(`ID користувача: ${firstId}`)
    );
    assert.equal(firstNameNotifications.length, 1);
    assert.ok(telegramMessages.some((message) =>
      message.includes("⭐ Нова оцінка Roadwise") &&
      message.includes(`Ім’я користувача: Перейменований\nID користувача: ${firstId}`)
    ));
    assert.ok(telegramMessages.some((message) =>
      message.includes("💬 Нове повідомлення Roadwise") &&
      message.includes(`Ім’я користувача: Перейменований\nID користувача: ${firstId}`)
    ));
    assert.ok(telegramMessages.some((message) =>
      message.includes("⚠️ Помилка в питанні") &&
      message.includes(`Ім’я користувача: Перейменований\nID користувача: ${firstId}`)
    ));
    const expressId = "00000000-0000-4000-8000-000000000010";
    assert.equal((await score(firstId, expressId, "express", 5, 6)).status, 400);
    const express = await score(firstId, expressId, "express", 5, 5);
    assert.equal((await express.json()).awardedPoints, 2);
    assert.equal((await (await score(firstId, expressId, "express", 5, 5)).json()).duplicate, true);
    assert.equal((await score(firstId, "00000000-0000-4000-8000-000000000011", "express", 5, 5)).status, 429);
    const oneMistake = await score(secondId, "00000000-0000-4000-8000-000000000012", "express", 4, 5);
    assert.equal((await oneMistake.json()).awardedPoints, 1);
    const twoMistakes = await score("22222222222222222222222222222222", "00000000-0000-4000-8000-000000000013", "express", 3, 5);
    assert.equal((await twoMistakes.json()).awardedPoints, 1);
    const threeMistakes = await score("33333333333333333333333333333333", "00000000-0000-4000-8000-000000000014", "express", 2, 5);
    assert.equal((await threeMistakes.json()).awardedPoints, 0);
  } finally {
    if (server && server.exitCode === null) {
      server.kill();
      await once(server, "exit");
    }
    await rm(directory, { recursive: true, force: true });
  }
});
