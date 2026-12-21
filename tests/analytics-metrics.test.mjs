import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const elements = new Map();
const document = {
  querySelector(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, { classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, innerHTML: "", textContent: "", value: "" });
    }
    return elements.get(selector);
  },
  querySelectorAll: () => []
};
const script = await readFile(new URL("../analytics.js", import.meta.url), "utf8");
const context = vm.createContext({ document, window: { prompt: () => null }, Intl, Date });
vm.runInContext(script, context);

test("weekly active count requires two consecutive days and five completed tests within the seven UTC days", () => {
  const activity = (testsCompleted) => ({ testsCompleted });
  const visitors = [
    { activityByDay: { "2026-02-23": activity(2), "2026-02-24": activity(3) } },
    { activityByDay: { "2026-02-24": activity(2), "2026-02-25": activity(2) } },
    { activityByDay: { "2026-02-23": activity(3), "2026-02-25": activity(2) } },
    { activityByDay: { "2026-02-22": activity(5), "2026-02-23": activity(0), "2026-02-24": activity(0) } },
    { activityByDay: { "2026-02-28": activity(null), "2026-03-01": activity(5) } },
    { activityByDay: { "2026-03-01": activity(5), "2026-03-02": activity(5) } }
  ];
  assert.equal(context.countWeeklyActiveVisitors(visitors, new Date("2026-03-01T12:00:00Z")), 2);
});

test("summary shows active users and visitors with a current streak of at least two", () => {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const activityByDay = {
    [today.toISOString().slice(0, 10)]: { testsCompleted: 3 },
    [yesterday.toISOString().slice(0, 10)]: { testsCompleted: 2 }
  };
  context.renderSummary({
    visitors: [
      { activeDays: 2, currentStreak: 2, testStarts: 5, testsCompleted: 5, activityByDay },
      { activeDays: 3, currentStreak: 1, testStarts: 1, testsCompleted: 1, activityByDay: {} }
    ],
    totalUniqueVisitors: 2, totalPageViews: 3, totalTestsCompleted: 6, totalTestStarts: 6, completionRate: 100
  });
  const html = elements.get("#summary-cards").innerHTML;
  assert.match(html, /Активні за 7 днів<\/span><strong>1<\/strong>/);
  assert.match(html, /Поточний стрік від 2 днів<\/span><strong>1<\/strong>/);
});

test("overview includes the total Telegram-connected account count", () => {
  context.renderSummary({
    visitors: [], totalUniqueVisitors: 10, totalPageViews: 20,
    totalTestsCompleted: 4, totalTestStarts: 5, completionRate: 80,
    telegramUserCount: 7, telegramStatusAvailable: true
  });
  assert.match(elements.get("#summary-cards").innerHTML, /Користувачі з Telegram<\/span><strong>7<\/strong>/);
});

test("daily activity shows returning-visitor percentage instead of page views", () => {
  context.renderDays({
    daily: {
      "2026-03-02": { repeatVisitors: 1, uniqueVisitors: 4, views: 17 },
      "2026-03-01": { repeatVisitors: 0, uniqueVisitors: 0, views: 0 }
    }
  });
  const html = elements.get("#days-table").innerHTML;
  assert.match(html, /<td>25%<\/td>\s*<td>4<\/td>/);
  assert.match(html, /<td>—<\/td>\s*<td>0<\/td>/);
  assert.doesNotMatch(html, /<td>17<\/td>/);
});

test("monthly summary renders month totals across calendar month boundaries", () => {
  context.renderMonthly({
    daily: {
      "2026-01-31": { uniqueVisitors: 3, testStarts: 4, testsCompleted: 2 },
      "2026-02-02": { uniqueVisitors: 2, testStarts: 3, testsCompleted: 1 }
    }
  });
  const html = elements.get("#monthly-table").innerHTML;
  assert.match(html, /<td>Увесь період<\/td>\s*<td>2<\/td>\s*<td>7<\/td>\s*<td>3<\/td>/);
  assert.match(html, /лютий 2026/);
  assert.match(html, /<td>лютий 2026 р\.<\/td>\s*<td>1<\/td>\s*<td>3<\/td>\s*<td>1<\/td>/);
  assert.match(html, /<td>січень 2026 р\.<\/td>\s*<td>3<\/td>\s*<td>4<\/td>\s*<td>2<\/td>/);
});

test("visitor table shows a Telegram badge only for linked accounts", () => {
  context.renderVisitors({
    visitors: [
      { id: "0123456789abcdef0123456789abcdef", name: "Авторизований", testsCompleted: 1, telegramAuthenticated: true },
      { id: "abcdef0123456789abcdef0123456789", name: "Гість", testsCompleted: 1, telegramAuthenticated: false }
    ]
  });
  const html = elements.get("#visitors-table").innerHTML;
  assert.match(html, /Авторизований<span class="analytics-telegram-badge"/);
  assert.doesNotMatch(html, /Гість<span class="analytics-telegram-badge"/);
  assert.equal((html.match(/analytics-telegram-badge/g) || []).length, 1);
});
