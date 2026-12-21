import http from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { AVAILABLE_TOPICS, INSTRUCTOR_MODE_CONFIG, RANDOM_TEST_CATEGORIES } from "./available-topics.js";
import { isUserStorageKey, mergeUserStorage, validateUserStorageSnapshot } from "./user-data.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const maxBodySize = 20_000;
const maxUserDataBodySize = 12_000_000;
const analyticsPath = path.join(root, "analytics.json");
const completedTestRetentionMs = 365 * 24 * 60 * 60 * 1000;
const questionsDir = path.join(root, "questions.by-topic");
let questionsByIdCache = null;
const analyticsKey = process.env.ANALYTICS_KEY;
const AVAILABLE_RANDOM_TOPICS = AVAILABLE_TOPICS;
const criticalAlertCooldownMs = 5 * 60 * 1000;
const reportRateLimitMax = Number(process.env.REPORT_RATE_LIMIT_MAX || 5);
const reportRateLimitWindowMs = Number(process.env.REPORT_RATE_LIMIT_WINDOW_MS || 10 * 60 * 1000);
const telegramRateLimitMax = Number(process.env.TELEGRAM_RATE_LIMIT_MAX || 20);
const telegramRateLimitWindowMs = Number(process.env.TELEGRAM_RATE_LIMIT_WINDOW_MS || 60 * 1000);
const targetedSurveyRateLimitEnabled = process.env.TARGETED_SURVEY_RATE_LIMIT_ENABLED === "true";
const analyticsRateLimitMax = Number(process.env.ANALYTICS_RATE_LIMIT_MAX || 120);
const analyticsRateLimitWindowMs = Number(process.env.ANALYTICS_RATE_LIMIT_WINDOW_MS || 60 * 1000);
const visitorCookieName = "roadwise_visitor";
const telegramSessionCookieName = "roadwise_session";
const telegramSessionDurationSeconds = 30 * 24 * 60 * 60;
const telegramChallengeLifetimeMs = 5 * 60 * 1000;
const maxTelegramLoginChallenges = 10_000;
const visitorThanksReactionCookieName = "roadwise_thanks_reacted";
const thankedVisitorId = "";
const bugReportThankedVisitorId = "ecbde032cdad6b5f78f715ccc54b03ba";
const SEO_CATEGORIES = {
  a: { slug: "a", label: "A, A1", name: "мотоциклів", description: "Тренуй додаткові питання для категорій A та A1: загальні правила, будова і терміни, відповідальність та безпека водіїв мотоциклів." },
  b: { slug: "b", label: "B, B1", name: "легкових автомобілів", description: "Готуйся до тестів для категорій B та B1: додаткові питання про автомобілі, будову, терміни, відповідальність і безпеку." },
  c: { slug: "c", label: "C, C1", name: "вантажних автомобілів", description: "Повторюй додаткові питання для категорій C та C1: вантажні автомобілі, правила їх експлуатації, безпека та відповідальність." },
  d: { slug: "d", label: "D, D1", name: "автобусів", description: "Тренуй додаткові питання для категорій D та D1: перевезення пасажирів автобусами, будова, безпека і відповідальність." },
  e: { slug: "e", label: "BE, C1E, CE, D1E, DE", name: "автомобілів із причепами", description: "Перевір знання для категорій BE, C1E, CE, D1E та DE: додаткові питання про транспортні состави й причепи." },
  t: { slug: "t", label: "T", name: "трамваїв і тролейбусів", description: "Готуйся до додаткових тестів для категорії T: загальні питання, будова, терміни, юридична відповідальність і безпека." }
};
const SEO_STATIC_PATHS = ["/pdr-test/", "/temy/", "/bilety/", "/kategorii/", "/znaky/", "/znaky-zaboronni/", "/huzhovyi-transport/"];
const targetedSurveyVersion = 2;
const targetedSurveyQuestions = [
  { title: "З якою метою ти найчастіше заходиш на Roadwise?", options: ["Готуюся до теоретичного іспиту", "Вчу окремі теми", "Повторюю складні питання", "Тренуюсь для себе", "Все одразу"] },
  { title: "Який формат тренування використовуєш найчастіше?", options: ["За темами", "За білетами", "Випадковий іспит", "Мої помилки"] },
  { title: "Чого тобі найбільше бракує або що варто покращити?", options: ["Пояснень до відповідей", "Більше різних режимів тренування", "Зручнішого повторення помилок", "Можливості зберігати питання по категоріях", "Нічого, усе необхідне є"], other: true },
  { title: "Наскільки вам зручно користуватися сайтом?", options: ["1", "2", "3", "4", "5"] },
  { title: "Наскільки ймовірно, що порадиш Roadwise друзям?", options: Array.from({ length: 11 }, (_, score) => String(score)) }
];
const excludedAnalyticsVisitors = new Set([
  "b23667de6c213192205a3b9f3f1fdf3f",
  "b23cfece3870fdc9affba62aad11d1af",
  "530821532936155f5aabe36598f3f105"
]);
const mimeTypes = { ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2" };

let analytics = loadAnalytics();
let analyticsWrite = Promise.resolve();
let lastCriticalAlert = new Map();
const reportRateLimit = new Map();
const telegramRateLimit = new Map();
const analyticsRateLimit = new Map();
const instructorRateLimit = new Map();
const instructorAdminFailureRateLimit = new Map();
const telegramLoginRateLimit = new Map();
const telegramLoginChallenges = new Map();
let databasePool = null;
let instructorPrisma = null;
let instructorApiHandler = null;
let schoolApiHandler = null;

function loadAnalytics() {
  try {
    const saved = JSON.parse(fs.readFileSync(analyticsPath, "utf8"));
    const visitors = saved.visitors || {};
    for (const visitor of Object.values(visitors)) {
      if (typeof visitor.name !== "string") visitor.name = "";
      if (!Number.isSafeInteger(visitor.points) || visitor.points < 0) visitor.points = 0;
      if (!Array.isArray(visitor.scoredTests)) visitor.scoredTests = [];
    }
    return {
      totalPageViews: saved.totalPageViews || 0,
      totalUniqueVisitors: saved.totalUniqueVisitors || 0,
      totalReturningVisitors: saved.totalReturningVisitors || 0,
      totalTestStarts: saved.totalTestStarts || 0,
      totalTestsCompleted: saved.totalTestsCompleted || 0,
      totalQuestionsAnswered: saved.totalQuestionsAnswered || 0,
      totalRatings: saved.totalRatings || 0,
      ratings: saved.ratings || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      daily: saved.daily || {},
      visitors
    };
  } catch {
    return { totalPageViews: 0, totalUniqueVisitors: 0, totalReturningVisitors: 0, totalTestStarts: 0, totalTestsCompleted: 0, totalQuestionsAnswered: 0, totalRatings: 0, ratings: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, daily: {}, visitors: {} };
  }
}

function saveAnalytics() {
  pruneCompletedTests();
  analyticsWrite = analyticsWrite.catch(() => { }).then(() => fs.promises.writeFile(analyticsPath, JSON.stringify(analytics, null, 2))).catch((error) => {
    console.error(`Analytics write error (${analyticsPath}):`, error.message);
    throw error;
  });
  return analyticsWrite;
}

function pruneCompletedTests() {
  const cutoff = Date.now() - completedTestRetentionMs;
  let changed = false;
  for (const visitor of Object.values(analytics.visitors)) {
    if (!Array.isArray(visitor.completedTests)) continue;
    const retained = visitor.completedTests.filter((test) => {
      const timestamp = Date.parse(test.completedAt);
      return Number.isFinite(timestamp) && timestamp >= cutoff;
    });
    if (retained.length !== visitor.completedTests.length) {
      visitor.completedTests = retained;
      changed = true;
    }
  }
  return changed;
}

function removeExpiredCompletedTests() {
  if (pruneCompletedTests()) saveAnalytics().catch((error) => console.error("Analytics write error:", error.message));
}

removeExpiredCompletedTests();
setInterval(removeExpiredCompletedTests, 60 * 60 * 1000).unref();

function parseCookies(request) {
  const cookies = {};
  for (const part of (request.headers.cookie || "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (!key || !value.length) continue;
    try {
      cookies[key] = decodeURIComponent(value.join("="));
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
  }
  return cookies;
}

function getVisitorId(request) {
  if (request.visitorId) return request.visitorId;
  const existing = parseCookies(request)[visitorCookieName];
  request.visitorId = existing && /^[a-f0-9]{32}$/.test(existing) ? existing : crypto.randomBytes(16).toString("hex");
  return request.visitorId;
}

function setVisitorCookie(response, visitorId) {
  setCookie(response, visitorCookieName, visitorId, "Max-Age=31536000; Path=/; SameSite=Lax; HttpOnly");
}

function setCookie(response, name, value, attributes) {
  const current = response.getHeader("Set-Cookie");
  const cookies = current ? (Array.isArray(current) ? current : [current]) : [];
  response.setHeader("Set-Cookie", [
    ...cookies.filter((cookie) => !cookie.startsWith(`${name}=`)),
    `${name}=${value}; ${attributes}`
  ]);
}

function setTelegramSessionCookie(response, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  setCookie(
    response,
    telegramSessionCookieName,
    token,
    `Max-Age=${telegramSessionDurationSeconds}; Path=/; SameSite=Lax; HttpOnly${secure}`
  );
}

function clearTelegramSessionCookie(response) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  setCookie(response, telegramSessionCookieName, "", `Max-Age=0; Path=/; SameSite=Lax; HttpOnly${secure}`);
}

function analyticsDay(day = new Date().toISOString().slice(0, 10)) {
  return analytics.daily[day] || { views: 0, visitors: [], newVisitors: 0, returningVisitors: 0, testStarts: 0, testsCompleted: 0, questionsAnswered: 0, modes: {}, topics: {} };
}

function visitorRecord(visitorId, now) {
  const visitor = analytics.visitors[visitorId] || { firstSeen: now, lastSeen: now, visits: 0, testStarts: 0, testsCompleted: 0, questionsAnswered: 0 };
  if (typeof visitor.name !== "string") visitor.name = "";
  if (!Number.isSafeInteger(visitor.points) || visitor.points < 0) visitor.points = 0;
  if (!Array.isArray(visitor.scoredTests)) visitor.scoredTests = [];
  visitor.activityByDay ||= {};
  visitor.feedbackSurvey ||= { status: "not_started", answers: [], version: targetedSurveyVersion };
  return visitor;
}

function telegramVisitorIdentity(visitorId) {
  const visitorName = analytics.visitors[visitorId]?.name;
  const name = typeof visitorName === "string" && visitorName.trim() ? visitorName.trim() : "не вказане";
  return `Ім’я користувача: ${name}\nID користувача: ${visitorId}`;
}

async function publicLeaderboard(visitorId) {
  const visitor = analytics.visitors[visitorId];
  const rankedVisitors = Object.entries(analytics.visitors)
    .filter(([, entry]) => typeof entry.name === "string" && entry.name.trim())
    .map(([id, entry]) => ({ id, name: entry.name, points: Number.isSafeInteger(entry.points) ? entry.points : 0 }))
    .sort((first, second) => second.points - first.points || first.name.localeCompare(second.name, "uk"));
  const topVisitors = rankedVisitors.slice(0, 10);
  const authenticatedVisitors = new Set();
  let telegramStatusAvailable = true;
  if (databasePool) {
    const visitorIds = [...new Set([visitorId, ...topVisitors.map(({ id }) => id)])];
    try {
      const result = await databasePool.query(
        "SELECT visitor_id FROM users WHERE visitor_id = ANY($1::text[])",
        [visitorIds]
      );
      for (const row of result.rows) authenticatedVisitors.add(row.visitor_id);
    } catch (error) {
      telegramStatusAvailable = false;
      void reportCriticalError(error, "leaderboard-telegram-status");
    }
  }
  const rank = rankedVisitors.findIndex((entry) => entry.id === visitorId);
  return {
    telegramStatusAvailable,
    profile: {
      name: visitor?.name || "",
      points: Number.isSafeInteger(visitor?.points) ? visitor.points : 0,
      rank: rank === -1 ? null : rank + 1,
      telegramAuthenticated: authenticatedVisitors.has(visitorId)
    },
    leaders: topVisitors.map(({ id, name, points }) => ({
      name,
      points,
      telegramAuthenticated: authenticatedVisitors.has(id)
    }))
  };
}

function leaderboardScorePayload(payload) {
  if (!payload || typeof payload !== "object") return null;
  const validId = typeof payload.completionId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.completionId);
  const validMode = ["random", "ticket", "topic", "saved", "express"].includes(payload.mode);
  const maximumTotal = payload.mode === "saved" ? Number.MAX_SAFE_INTEGER : 1000;
  const validResult = Number.isSafeInteger(payload.total) && payload.total > 0 && payload.total <= maximumTotal &&
    Number.isSafeInteger(payload.correct) && payload.correct >= 0 && payload.correct <= payload.total &&
    (payload.mode !== "express" || payload.total === 5);
  const validCategory = payload.category === undefined || payload.category === null ||
    payload.category === "instructor" || Object.hasOwn(RANDOM_TEST_CATEGORIES, payload.category);
  const validTicket = payload.ticket === undefined || payload.ticket === null ||
    (Number.isInteger(payload.ticket) && payload.ticket > 0 && payload.ticket <= 10000);
  const hasTicketIdentity = payload.mode !== "ticket" ||
    (payload.category !== undefined && payload.category !== null && Number.isInteger(payload.ticket) && payload.ticket > 0);
  const validTopic = payload.mode !== "topic" ||
    (typeof payload.topic === "string" && payload.topic.trim().length > 0 && payload.topic.length <= 200);
  return validId && validMode && validResult && validCategory && validTicket && hasTicketIdentity && validTopic
    ? {
      completionId: payload.completionId,
      mode: payload.mode,
      total: payload.total,
      correct: payload.correct,
      topic: payload.mode === "topic" ? payload.topic.trim() : null,
      category: payload.mode === "ticket" ? payload.category : null,
      ticket: payload.mode === "ticket" ? payload.ticket : null
    }
    : null;
}

function leaderboardPoints({ mode, total, correct }) {
  const percent = correct / total * 100;
  if (mode === "express") return correct === 5 ? 2 : correct >= 3 ? 1 : 0;
  if (mode === "saved") return 0;
  if (mode === "topic") return percent >= 70 ? 1 : 0;
  if (mode === "ticket") return percent === 100 ? 5 : percent >= 90 ? 3 : percent >= 70 ? 2 : 0;
  if (percent === 100) return 7;
  if (percent >= 90) return 5;
  if (percent >= 70) return 3;
  return 0;
}

function testLimitRequest(request) {
  const params = new URL(request.url, "http://localhost").searchParams;
  const mode = params.get("mode");
  if (mode === "topic") {
    const topic = params.get("topic")?.trim() ?? "";
    return topic && topic.length <= 200 ? { mode, topic } : null;
  }
  if (mode === "ticket") {
    const category = params.get("category");
    const ticket = Number(params.get("ticket"));
    return (category === "instructor" || Object.hasOwn(RANDOM_TEST_CATEGORIES, category)) &&
      Number.isInteger(ticket) && ticket > 0 && ticket <= 10000
      ? { mode, category, ticket }
      : null;
  }
  if (mode === "saved") {
    const total = Number(params.get("total"));
    return Number.isSafeInteger(total) && total > 0 ? { mode, total } : null;
  }
  return null;
}

function testAttemptLimit(visitor, request, now = Date.now()) {
  const cutoff = now - 24 * 60 * 60 * 1000;
  const recentAttempts = visitor.scoredTests.filter((test) => {
    const completedAt = Date.parse(test.completedAt);
    return Number.isFinite(completedAt) && completedAt > cutoff && completedAt <= now;
  });
  let attempts;
  let limit;
  let message;
  if (request.mode === "topic") {
    attempts = recentAttempts.filter((test) => test.mode === "topic" && test.topic === request.topic);
    limit = 2;
    // message = "Цю тему вже проходили 2 рази за останні 24 години. Спробуй пізніше.";
    message = "Забагато спроб на сьогодні. Спробуй іншу тему.";
  } else if (request.mode === "ticket") {
    attempts = recentAttempts.filter((test) =>
      test.mode === "ticket" && test.category === request.category && test.ticket === request.ticket
    );
    limit = 3;
    // message = "Цей білет уже проходили 3 рази за останні 24 години. Спробуй пізніше.";
    message = "Забагато спроб на сьогодні. Спробуй інші білети.";
  } else {
    attempts = recentAttempts.filter((test) => test.mode === "saved");
    limit = request.total > 100 ? null : request.total < 50 ? 2 : 5;
    // message = request.total > 100 ? "" : `Для ${request.total} збережених питань ліміт — ${limit} проходжень за 24 години. Спробуй пізніше.`;
    message = "Не зациклюся на збережених питаннях, попрацюй над білетами.";

  }
  const remaining = limit === null ? null : Math.max(0, limit - attempts.length);
  return {
    allowed: limit === null || attempts.length < limit,
    limit,
    remaining,
    message: limit === null || attempts.length < limit ? "" : message
  };
}

function getTestEligibility(request, response) {
  const query = testLimitRequest(request);
  if (!query) {
    sendJson(response, 400, { error: "Некоректні дані для перевірки ліміту тесту" });
    return;
  }
  const visitorId = getVisitorId(request);
  setVisitorCookie(response, visitorId);
  const visitor = visitorRecord(visitorId, new Date().toISOString());
  sendJson(response, 200, testAttemptLimit(visitor, query));
}

async function saveLeaderboardName(request, response) {
  try {
    const payload = JSON.parse(await readBody(request));
    const name = typeof payload?.name === "string" ? payload.name.trim() : "";
    if (!name || Array.from(name).length > 30 || /[\u0000-\u001f\u007f]/.test(name)) {
      sendJson(response, 400, { error: "Вкажіть ім’я довжиною до 30 символів" });
      return;
    }
    const visitorId = getVisitorId(request);
    setVisitorCookie(response, visitorId);
    const now = new Date().toISOString();
    const visitor = visitorRecord(visitorId, now);
    const welcomeBonus = visitor.name.trim() ? 0 : 5;
    visitor.points += welcomeBonus;
    visitor.name = name;
    visitor.lastSeen = now;
    analytics.visitors[visitorId] = visitor;
    try {
      await saveAnalytics();
    } catch (error) {
      reportCriticalError(error, "leaderboard-name-write");
      sendJson(response, 500, { error: "Не вдалося зберегти ім’я" });
      return;
    }
    if (welcomeBonus > 0) void notifyLeaderboardNameTelegram(visitorId);
    sendJson(response, 200, { ...await publicLeaderboard(visitorId), welcomeBonus });
  } catch (error) {
    const status = error.message === "Повідомлення завелике" ? 413 : error instanceof SyntaxError ? 400 : 500;
    sendJson(response, status, { error: "Не вдалося зберегти ім’я" });
  }
}

async function recordLeaderboardScore(request, response) {
  try {
    const payload = leaderboardScorePayload(JSON.parse(await readBody(request)));
    if (!payload) {
      sendJson(response, 400, { error: "Некоректний результат тесту" });
      return;
    }
    const visitorId = getVisitorId(request);
    setVisitorCookie(response, visitorId);
    const now = new Date().toISOString();
    const visitor = visitorRecord(visitorId, now);
    if (visitor.scoredTests.some((test) => test.completionId === payload.completionId)) {
      try {
        await saveAnalytics();
      } catch (error) {
        reportCriticalError(error, "leaderboard-score-write");
        sendJson(response, 500, { error: "Не вдалося зарахувати пряники" });
        return;
      }
      sendJson(response, 200, { awardedPoints: 0, points: visitor.points, duplicate: true });
      return;
    }
    if (payload.mode === "express" && visitor.scoredTests.some((test) =>
      test.mode === "express" && Date.parse(test.completedAt) > Date.now() - 24 * 60 * 60 * 1000
    )) {
      sendJson(response, 429, { error: "Наступна спроба експрес-тесту буде доступна через добу." });
      return;
    }
    if (["topic", "ticket", "saved"].includes(payload.mode)) {
      const request = payload.mode === "topic"
        ? { mode: payload.mode, topic: payload.topic }
        : payload.mode === "ticket"
          ? { mode: payload.mode, category: payload.category, ticket: payload.ticket }
          : { mode: payload.mode, total: payload.total };
      const eligibility = testAttemptLimit(visitor, request);
      if (!eligibility.allowed) {
        sendJson(response, 429, { error: eligibility.message });
        return;
      }
    }
    const awardedPoints = leaderboardPoints(payload);
    visitor.points += awardedPoints;
    visitor.scoredTests.push({
      completionId: payload.completionId,
      mode: payload.mode,
      topic: payload.topic,
      category: payload.category,
      ticket: payload.ticket,
      total: payload.total,
      awardedPoints,
      completedAt: now
    });
    visitor.lastSeen = now;
    analytics.visitors[visitorId] = visitor;
    try {
      await saveAnalytics();
    } catch (error) {
      reportCriticalError(error, "leaderboard-score-write");
      sendJson(response, 500, { error: "Не вдалося зарахувати пряники" });
      return;
    }
    sendJson(response, 200, { awardedPoints, points: visitor.points, duplicate: false });
  } catch (error) {
    const status = error.message === "Повідомлення завелике" ? 413 : error instanceof SyntaxError ? 400 : 500;
    sendJson(response, status, { error: "Не вдалося зарахувати пряники" });
  }
}

async function getLeaderboard(request, response, dailyCheckIn = true) {
  try {
    const visitorId = getVisitorId(request);
    setVisitorCookie(response, visitorId);
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const yesterday = new Date(Date.parse(`${today}T00:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10);
    const visitor = visitorRecord(visitorId, now);
    const lastRewardDate = typeof visitor.lastDailyRewardDate === "string" ? visitor.lastDailyRewardDate : "";
    const dailyReward = dailyCheckIn ? (lastRewardDate === today ? 0 : lastRewardDate === yesterday ? 2 : 1) : 0;
    if (dailyReward > 0) {
      visitor.dailyRewardStreak = lastRewardDate === yesterday && Number.isSafeInteger(visitor.dailyRewardStreak)
        ? visitor.dailyRewardStreak + 1
        : 1;
      visitor.lastDailyRewardDate = today;
      visitor.points += dailyReward;
      visitor.lastSeen = now;
      analytics.visitors[visitorId] = visitor;
      try {
      await saveAnalytics();
      } catch (error) {
        reportCriticalError(error, "leaderboard-daily-reward-write");
        sendJson(response, 500, { error: "Не вдалося зарахувати щоденні пряники" });
        return;
      }
    }
    const leaderboard = await publicLeaderboard(visitorId);
    sendJson(response, 200, dailyCheckIn ? { ...leaderboard, dailyReward } : leaderboard);
  } catch (error) {
    reportCriticalError(error, "leaderboard-read");
    sendJson(response, 500, { error: "Не вдалося завантажити рейтинг" });
  }
}

function visitorActivityDay(visitor, date) {
  visitor.activityByDay[date] ||= { views: 0, testStarts: 0, testsCompleted: 0 };
  return visitor.activityByDay[date];
}

function trackPageView(request, response) {
  const visitorId = getVisitorId(request);
  setVisitorCookie(response, visitorId);
  if (excludedAnalyticsVisitors.has(visitorId)) return;
  const now = new Date().toISOString();
  const date = now.slice(0, 10);
  const daily = analyticsDay(date);
  const visitor = visitorRecord(visitorId, now);
  visitorActivityDay(visitor, date).views += 1;
  const isReturning = visitor.visits > 0;
  daily.views += 1;
  if (!daily.visitors.includes(visitorId)) daily.visitors.push(visitorId);
  if (!isReturning) daily.newVisitors += 1;
  else daily.returningVisitors += 1;
  visitor.visits += 1;
  visitor.lastSeen = now;
  analytics.visitors[visitorId] = visitor;
  analytics.totalPageViews += 1;
  if (!isReturning) analytics.totalUniqueVisitors += 1;
  else analytics.totalReturningVisitors += 1;
  analytics.daily[date] = daily;
  saveAnalytics().catch((error) => console.error("Analytics write error:", error.message));
}

async function publicAnalytics() {
  removeExpiredCompletedTests();
  const authenticatedVisitors = new Set();
  const visitorIds = Object.keys(analytics.visitors);
  let telegramStatusAvailable = Boolean(databasePool);
  let telegramUserCount = null;
  if (databasePool) {
    try {
      const result = await databasePool.query(
        `SELECT COUNT(*)::int AS total,
          COALESCE(array_agg(visitor_id) FILTER (WHERE visitor_id = ANY($1::text[])), ARRAY[]::text[]) AS visitor_ids
         FROM users`,
        [visitorIds]
      );
      telegramUserCount = result.rows[0]?.total ?? 0;
      for (const visitorId of result.rows[0]?.visitor_ids || []) authenticatedVisitors.add(visitorId);
    } catch (error) {
      telegramStatusAvailable = false;
      void reportCriticalError(error, "analytics-telegram-status");
    }
  }
  const daily = Object.fromEntries(Object.entries(analytics.daily).map(([date, value]) => {
    const dayVisitors = value.visitors || [];
    const repeatVisitors = dayVisitors.filter((visitorId) => {
      const firstSeen = analytics.visitors[visitorId]?.firstSeen;
      return typeof firstSeen === "string" && firstSeen.slice(0, 10) < date;
    }).length;
    return [date, {
      views: value.views,
      uniqueVisitors: dayVisitors.length,
      repeatVisitors,
      newVisitors: value.newVisitors || 0,
      returningVisitors: value.returningVisitors || 0,
      testStarts: value.testStarts || 0,
      testsCompleted: value.testsCompleted || 0,
      questionsAnswered: value.questionsAnswered || 0,
      modes: value.modes || {},
      topics: value.topics || {}
    }];
  }));
  const visitorDates = new Map();
  for (const [date, value] of Object.entries(analytics.daily)) {
    for (const visitorId of value.visitors || []) {
      if (!visitorDates.has(visitorId)) visitorDates.set(visitorId, new Set());
      visitorDates.get(visitorId).add(date);
    }
  }
  const visitors = Object.entries(analytics.visitors).map(([id, visitor]) => {
    const activeDates = visitorDates.get(id) || new Set();
    for (const date of Object.keys(visitor.activityByDay || {})) activeDates.add(date);
    const dates = [...activeDates].sort();
    const activityByDay = Object.fromEntries(dates.map((date) => {
      const activity = visitor.activityByDay?.[date];
      return [date, activity
        ? { views: activity.views, testStarts: activity.testStarts, testsCompleted: activity.testsCompleted, recorded: true }
        : { views: null, testStarts: null, testsCompleted: null, recorded: false }];
    }));
    let bestStreak = 0;
    let streak = 0;
    let previousDay = null;
    for (const date of dates) {
      const currentDay = Date.parse(`${date}T00:00:00Z`);
      streak = previousDay !== null && currentDay - previousDay === 86_400_000 ? streak + 1 : 1;
      bestStreak = Math.max(bestStreak, streak);
      previousDay = currentDay;
    }
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const currentStreak = dates.length && (dates[dates.length - 1] === today || dates[dates.length - 1] === yesterday) ? streak : 0;
    return {
      id,
      name: visitor.name || "",
      firstSeen: visitor.firstSeen,
      lastSeen: visitor.lastSeen,
      visits: visitor.visits || 0,
      testStarts: visitor.testStarts || 0,
      testsCompleted: visitor.testsCompleted || 0,
      questionsAnswered: visitor.questionsAnswered || 0,
      activeDays: dates.length,
      points: visitor.points || 0,
      telegramAuthenticated: authenticatedVisitors.has(id),
      currentStreak,
      bestStreak,
      activityByDay,
      completedTests: visitor.completedTests || []
    };
  }).sort((first, second) => Date.parse(second.lastSeen || 0) - Date.parse(first.lastSeen || 0));
  return {
    totalPageViews: analytics.totalPageViews,
    totalUniqueVisitors: analytics.totalUniqueVisitors,
    totalReturningVisitors: analytics.totalReturningVisitors,
    totalTestStarts: analytics.totalTestStarts,
    totalTestsCompleted: analytics.totalTestsCompleted,
    totalQuestionsAnswered: analytics.totalQuestionsAnswered,
    totalRatings: analytics.totalRatings,
    ratings: analytics.ratings,
    telegramStatusAvailable,
    telegramUserCount,
    completionRate: analytics.totalTestStarts ? Math.round((analytics.totalTestsCompleted / analytics.totalTestStarts) * 100) : 0,
    daily,
    visitors
  };
}

function corsHeaders(request) {
  const origin = request.headers.origin;
  return origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", Vary: "Origin" }
    : {};
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    Expires: "0",
    ...response.corsHeaders
  });
  response.end(JSON.stringify(payload));
}

function allowAnalyticsEvent(request, response) {
  pruneRateLimitStore(analyticsRateLimit, analyticsRateLimitWindowMs);
  const limit = consumeRateLimit(analyticsRateLimit, requestIp(request), analyticsRateLimitMax, analyticsRateLimitWindowMs);
  if (!limit.allowed) {
    rejectRateLimitedRequest(response, limit.retryAfter);
    return false;
  }
  return true;
}

function analyticsEventPayload(payload) {
  if (!payload || typeof payload !== "object") return null;
  const allowedEvents = new Set(["page_view", "test_started", "test_completed", "site_rating"]);
  const event = typeof payload.event === "string" ? payload.event : "";
  if (!allowedEvents.has(event)) return null;
  const mode = typeof payload.mode === "string" ? payload.mode.slice(0, 40) : "unknown";
  const topic = typeof payload.topic === "string" ? payload.topic.slice(0, 200) : "all";
  const total = Number.isInteger(payload.total) ? Math.max(0, Math.min(payload.total, 1000)) : 0;
  const correct = Number.isInteger(payload.correct) ? Math.max(0, Math.min(payload.correct, total)) : 0;
  const rating = Number.isInteger(payload.rating) && payload.rating >= 1 && payload.rating <= 5 ? payload.rating : null;
  const category = payload.category ?? null;
  const ticket = payload.ticket ?? null;
  if (event === "site_rating" && rating === null) return null;
  if (category !== null && (typeof category !== "string" || (category !== "instructor" && !Object.hasOwn(RANDOM_TEST_CATEGORIES, category)))) return null;
  if (ticket !== null && (!Number.isInteger(ticket) || ticket < 1 || ticket > 10000)) return null;
  return { event, mode, topic, total, correct, rating, category, ticket };
}

function recordCompletedTest(visitor, payload, completedAt) {
  visitor.completedTests ||= [];
  visitor.completedTests.push({
    completedAt,
    mode: payload.mode,
    topic: payload.mode === "topic" && payload.topic !== "all" ? payload.topic : null,
    category: payload.category,
    ticket: payload.mode === "ticket" ? payload.ticket : null
  });
}

function ratingText(payload) {
  return [
    "⭐ Нова оцінка Roadwise",
    `Оцінка: ${payload.rating}/5`,
    telegramVisitorIdentity(payload.visitorId),
    `Час: ${new Date().toISOString()}`
  ].join("\n\n");
}

async function sendRatingToTelegram(payload) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.error("Rating notification skipped: Telegram is not configured");
    return;
  }
  pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
  const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
  if (!telegramLimit.allowed) {
    console.error(`Rating notification skipped: Telegram rate limit exceeded, retry in ${telegramLimit.retryAfter}s`);
    return;
  }
  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: ratingText(payload).slice(0, 4000) })
    });
    if (!telegramResponse.ok) console.error("Telegram rating notification failed:", await telegramResponse.text());
  } catch (error) {
    console.error("Telegram rating notification request failed:", errorDetails(error));
  }
}

async function trackAnalyticsEvent(request, response) {
  try {
    const payload = analyticsEventPayload(JSON.parse(await readBody(request)));
    if (!payload) {
      sendJson(response, 400, { error: "Некоректна аналітична подія" });
      return;
    }
    const visitorId = getVisitorId(request);
    setVisitorCookie(response, visitorId);
    if (excludedAnalyticsVisitors.has(visitorId)) {
      sendJson(response, 204, null);
      return;
    }
    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    const day = analyticsDay(date);
    const visitor = visitorRecord(visitorId, now);
    const visitorDay = visitorActivityDay(visitor, date);
    const modeKey = payload.mode || "unknown";
    const topicKey = payload.topic || "all";
    day.modes[modeKey] = day.modes[modeKey] || { starts: 0, completed: 0 };
    day.topics[topicKey] = day.topics[topicKey] || { starts: 0, completed: 0 };
    if (payload.event === "site_rating") {
      analytics.totalRatings += 1;
      analytics.ratings[payload.rating] = (analytics.ratings[payload.rating] || 0) + 1;
      visitor.lastRating = payload.rating;
      await sendRatingToTelegram({ rating: payload.rating, visitorId });
    } else if (payload.event === "page_view") {
      const isReturning = visitor.visits > 0;
      day.views += 1;
      if (!day.visitors.includes(visitorId)) day.visitors.push(visitorId);
      if (!isReturning) {
        day.newVisitors += 1;
        analytics.totalUniqueVisitors += 1;
      } else {
        day.returningVisitors += 1;
        analytics.totalReturningVisitors += 1;
      }
      analytics.totalPageViews += 1;
      visitor.visits += 1;
      visitorDay.views += 1;
    } else if (payload.event === "test_started") {
      analytics.totalTestStarts += 1;
      day.testStarts += 1;
      day.modes[modeKey].starts += 1;
      day.topics[topicKey].starts += 1;
      visitor.testStarts += 1;
      visitorDay.testStarts += 1;
    } else {
      analytics.totalTestsCompleted += 1;
      analytics.totalQuestionsAnswered += payload.total;
      day.testsCompleted += 1;
      day.questionsAnswered += payload.total;
      day.modes[modeKey].completed += 1;
      day.topics[topicKey].completed += 1;
      visitor.testsCompleted += 1;
      visitor.questionsAnswered += payload.total;
      visitorDay.testsCompleted += 1;
      recordCompletedTest(visitor, payload, now);
    }
    visitor.lastSeen = now;
    analytics.visitors[visitorId] = visitor;
    analytics.daily[date] = day;
    try {
      await saveAnalytics();
    } catch (error) {
      reportCriticalError(error, "analytics-write");
      sendJson(response, 500, { error: "Не вдалося зберегти аналітичну подію" });
      return;
    }
    sendJson(response, 204, null);
  } catch (error) {
    sendJson(response, error.message === "Повідомлення завелике" ? 413 : 400, { error: "Не вдалося зберегти аналітичну подію" });
  }
}

function requestIp(request) {
  return request.headers["x-forwarded-for"]?.split(",")[0].trim() || request.socket.remoteAddress || "unknown";
}

function loadTopicIndex() {
  const indexFile = fs.existsSync(path.join(questionsDir, "index.json"))
    ? "index.json"
    : "index.json";
  return JSON.parse(fs.readFileSync(path.join(questionsDir, indexFile), "utf8"));
}

function loadTopicFile(file) {
  const filePath = path.join(questionsDir, file);
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function shuffleArray(items) {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function getRandomQuestions(count, category = null) {
  const index = loadTopicIndex();
  const selectedTopics = category ? RANDOM_TEST_CATEGORIES[category].topicIds : [];
  const categoryTopicIds = new Set(Object.values(RANDOM_TEST_CATEGORIES).flatMap(({ topicIds }) => topicIds));
  const entries = index.filter((entry) => {
    const topicId = entry.file.replace(/\.json$/, "");
    if (AVAILABLE_RANDOM_TOPICS.length && !AVAILABLE_RANDOM_TOPICS.includes(topicId)) return false;
    return !category || !categoryTopicIds.has(topicId) || selectedTopics.includes(topicId);
  });
  const pool = entries.flatMap((entry) => loadTopicFile(entry.file));
  return shuffleArray(pool).slice(0, count);
}

function getQuestionsByIds(ids) {
  if (!questionsByIdCache) {
    questionsByIdCache = new Map();
    for (const entry of loadTopicIndex()) {
      for (const question of loadTopicFile(entry.file)) {
        questionsByIdCache.set(question.id, question);
      }
    }
  }
  return [...new Set(ids)].map((id) => questionsByIdCache.get(id)).filter(Boolean);
}

async function handleQuestionsByIds(request, response) {
  try {
    const payload = JSON.parse(await readBody(request));
    if (!Array.isArray(payload?.ids) || payload.ids.length > 1000 || payload.ids.some((id) => typeof id !== "string" || !/^PDF-\d{4,8}$/.test(id))) {
      sendJson(response, 400, { error: "Некоректний список ID питань" });
      return;
    }
    sendJson(response, 200, { questions: getQuestionsByIds(payload.ids) });
  } catch (error) {
    reportCriticalError(error, "questions-by-ids");
    sendJson(response, 500, { error: "Не вдалося завантажити питання для повторення" });
  }
}

function generateTicketSet(groups, ticketSize = 20, fillPartialTickets = false) {
  const allQuestions = groups.flat();
  const questionsByTopic = new Map();
  allQuestions.forEach((question) => {
    const topicQuestions = questionsByTopic.get(question.topic) || [];
    topicQuestions.push(question);
    questionsByTopic.set(question.topic, topicQuestions);
  });
  const ticketCount = Math.ceil(allQuestions.length / ticketSize);
  if (!ticketCount) return [];
  const tickets = Array.from({ length: ticketCount }, () => []);
  let ticketIndex = 0;
  questionsByTopic.forEach((topicQuestions) => {
    topicQuestions.forEach((question) => {
      tickets[ticketIndex].push(question);
      ticketIndex = (ticketIndex + 1) % ticketCount;
    });
  });
  if (fillPartialTickets && allQuestions.length >= ticketSize) {
    tickets.forEach((ticket, index) => {
      const includedIds = new Set(ticket.map((question) => question.id));
      const startIndex = (index * ticketSize) % allQuestions.length;
      for (let offset = 0; ticket.length < ticketSize && offset < allQuestions.length; offset += 1) {
        const question = allQuestions[(startIndex + offset) % allQuestions.length];
        if (!includedIds.has(question.id)) {
          ticket.push(question);
          includedIds.add(question.id);
        }
      }
    });
  }
  return tickets;
}

function handleTicketQuestions(request, response) {
  try {
    const url = new URL(request.url, "http://localhost");
    const category = url.searchParams.get("category");
    const requestedNumber = Number(url.searchParams.get("number"));
    if (category !== "instructor" && (!category || !Object.hasOwn(RANDOM_TEST_CATEGORIES, category))) {
      sendJson(response, 400, { error: "Некоректна категорія" });
      return;
    }
    if (!Number.isInteger(requestedNumber) || requestedNumber < 1) {
      sendJson(response, 400, { error: "Некоректний номер білета" });
      return;
    }

    const index = loadTopicIndex();
    const selectedTopicIds = category === "instructor" ? null : new Set(RANDOM_TEST_CATEGORIES[category].topicIds);
    const categoryTopicIds = new Set(Object.values(RANDOM_TEST_CATEGORIES).flatMap(({ topicIds }) => topicIds));
    const entries = index.filter((entry) => {
      const topicId = entry.file.replace(/\.json$/, "");
      if (AVAILABLE_RANDOM_TOPICS.length && !AVAILABLE_RANDOM_TOPICS.includes(topicId)) return false;
      return category === "instructor" || !categoryTopicIds.has(topicId) || selectedTopicIds.has(topicId);
    });
    const ticketSize = category === "instructor" ? INSTRUCTOR_MODE_CONFIG.ticketSize : 20;
    const tickets = generateTicketSet(entries.map((entry) => loadTopicFile(entry.file)), ticketSize, category === "instructor");
    const questions = tickets[requestedNumber - 1];
    if (!questions?.length) {
      sendJson(response, 404, { error: "Білет не знайдено" });
      return;
    }
    sendJson(response, 200, { questions });
  } catch (error) {
    reportCriticalError(error, "questions-ticket");
    sendJson(response, 500, { error: "Не вдалося отримати білет" });
  }
}

function handleRandomQuestions(request, response) {
  try {
    const url = new URL(request.url, "http://localhost");
    const requestedCount = Number(url.searchParams.get("count"));
    const count = Number.isInteger(requestedCount) && requestedCount > 0 ? Math.min(requestedCount, 60) : 20;
    const category = url.searchParams.get("category");
    if (category && !Object.hasOwn(RANDOM_TEST_CATEGORIES, category)) {
      sendJson(response, 400, { error: "Некоректна категорія" });
      return;
    }
    sendJson(response, 200, { questions: getRandomQuestions(count, category) });
  } catch (error) {
    reportCriticalError(error, "questions-random");
    sendJson(response, 500, { error: "Не вдалося отримати питання" });
  }
}

function consumeRateLimit(store, key, max, windowMs) {
  const now = Date.now();
  const timestamps = (store.get(key) || []).filter((timestamp) => now - timestamp < windowMs);
  if (timestamps.length >= max) {
    store.set(key, timestamps);
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000)) };
  }
  timestamps.push(now);
  store.set(key, timestamps);
  return { allowed: true, retryAfter: 0 };
}

function pruneRateLimitStore(store, windowMs) {
  const cutoff = Date.now() - windowMs;
  for (const [key, timestamps] of store) {
    const active = timestamps.filter((timestamp) => timestamp > cutoff);
    if (active.length) store.set(key, active);
    else store.delete(key);
  }
}

function rejectRateLimitedRequest(response, retryAfter) {
  response.setHeader("Retry-After", String(retryAfter));
  sendJson(response, 429, { error: "Забагато повідомлень. Спробуйте пізніше.", retryAfter });
}

function allowReport(request, response) {
  pruneRateLimitStore(reportRateLimit, reportRateLimitWindowMs);
  const clientLimit = consumeRateLimit(reportRateLimit, requestIp(request), reportRateLimitMax, reportRateLimitWindowMs);
  if (!clientLimit.allowed) {
    rejectRateLimitedRequest(response, clientLimit.retryAfter);
    return false;
  }
  return true;
}

function allowInstructorSubmission(request, response) {
  const windowMs = 60 * 60 * 1000;
  pruneRateLimitStore(instructorRateLimit, windowMs);
  const limit = consumeRateLimit(instructorRateLimit, requestIp(request), 5, windowMs);
  if (limit.allowed) return true;
  response.setHeader("Retry-After", String(limit.retryAfter));
  sendJson(response, 429, { error: "Забагато анкет. Спробуйте пізніше.", retryAfter });
  return false;
}

function allowInstructorAdminFailure(request, response) {
  const windowMs = 10 * 60 * 1000;
  pruneRateLimitStore(instructorAdminFailureRateLimit, windowMs);
  const remote = request.socket?.remoteAddress || "unknown";
  const forwarded = request.headers["x-forwarded-for"]?.split(",").pop()?.trim();
  const address = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(remote) && forwarded ? forwarded : remote;
  const limit = consumeRateLimit(instructorAdminFailureRateLimit, address, 10, windowMs);
  if (limit.allowed) return true;
  response.setHeader("Retry-After", String(limit.retryAfter));
  sendJson(response, 429, { error: "Забагато невдалих спроб. Спробуйте пізніше.", retryAfter: limit.retryAfter });
  return false;
}

function allowTargetedSurveyRequest(request, response) {
  return !targetedSurveyRateLimitEnabled || allowReport(request, response);
}

function allowTargetedSurveyTelegram(response = null) {
  if (!targetedSurveyRateLimitEnabled) return true;
  pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
  const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
  if (telegramLimit.allowed) return true;
  if (response) rejectRateLimitedRequest(response, telegramLimit.retryAfter);
  else console.error(`Survey notification skipped: Telegram rate limit exceeded, retry in ${telegramLimit.retryAfter}s`);
  return false;
}

function readBody(request, bodySizeLimit = maxBodySize) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > bodySizeLimit) {
        reject(new Error("Повідомлення завелике"));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function telegramText(payload) {
  const question = payload.question;
  return [
    "⚠️ Помилка в питанні",
    `ID: ${question.id}`,
    `Тема: ${question.topic}`,
    `Питання: ${question.text}`,
    `Обрана відповідь: ${question.selectedAnswer || "не обрано"}`,
    `Опис: ${payload.message}`,
    telegramVisitorIdentity(payload.visitorId)
  ].join("\n\n");
}

function feedbackText(payload) {
  return [
    "💬 Нове повідомлення Roadwise",
    `Повідомлення: ${payload.message}`,
    `Контакт: ${payload.contact || "анонімно"}`,
    telegramVisitorIdentity(payload.visitorId)
  ].join("\n\n");
}

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const telegramLoginBotUsername = (process.env.TELEGRAM_LOGIN_BOT_USERNAME || "").replace(/^@/, "");
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const telegramWebhookUrl = process.env.TELEGRAM_WEBHOOK_URL;
const telegramWebhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

function telegramLoginEnabled() {
  return Boolean(databasePool && TELEGRAM_BOT_TOKEN && /^[A-Za-z0-9_]{5,32}$/.test(telegramLoginBotUsername));
}

function telegramSessionPayload(request) {
  return {
    enabled: telegramLoginEnabled(),
    authenticated: Boolean(request.telegramUser),
    accountId: request.telegramUser?.telegramId || null,
    firstName: request.telegramUser?.firstName || null,
    username: request.telegramUser?.username || null
  };
}

async function loadTelegramSession(request, response) {
  const token = parseCookies(request)[telegramSessionCookieName];
  if (!token) return;
  if (!databasePool || !/^[a-f0-9]{64}$/.test(token)) {
    clearTelegramSessionCookie(response);
    return;
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const result = await databasePool.query(`
    SELECT u.telegram_id::text AS telegram_id, u.first_name, u.username, u.visitor_id
    FROM auth_sessions s
    JOIN users u ON u.telegram_id = s.telegram_id
    WHERE s.token_hash = $1 AND s.expires_at > now()
  `, [tokenHash]);
  const user = result.rows[0];
  if (!user) {
    clearTelegramSessionCookie(response);
    return;
  }

  request.telegramUser = {
    telegramId: user.telegram_id,
    firstName: user.first_name,
    username: user.username
  };
  if (typeof user.visitor_id === "string" && /^[a-f0-9]{32}$/.test(user.visitor_id)) {
    request.visitorId = user.visitor_id;
  }
}

function allowTelegramLogin(request, response) {
  pruneRateLimitStore(telegramLoginRateLimit, 10 * 60 * 1000);
  const limit = consumeRateLimit(telegramLoginRateLimit, requestIp(request), 10, 10 * 60 * 1000);
  if (limit.allowed) return true;
  rejectRateLimitedRequest(response, limit.retryAfter);
  return false;
}

function createTelegramLoginChallenge(visitorId) {
  const now = Date.now();
  for (const [hash, challenge] of telegramLoginChallenges) {
    if (challenge.expiresAt <= now) telegramLoginChallenges.delete(hash);
  }
  if (telegramLoginChallenges.size >= maxTelegramLoginChallenges) return null;
  const token = crypto.randomBytes(32).toString("hex");
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  telegramLoginChallenges.set(hash, { visitorId, expiresAt: now + telegramChallengeLifetimeMs });
  return token;
}

function consumeTelegramLoginChallenge(token, visitorId) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return false;
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const challenge = telegramLoginChallenges.get(hash);
  telegramLoginChallenges.delete(hash);
  return Boolean(challenge && challenge.expiresAt > Date.now() && challenge.visitorId === visitorId);
}

function getTelegramLoginChallenge(request, response) {
  if (!telegramLoginEnabled()) {
    sendJson(response, 503, { error: "Вхід через Telegram ще не налаштований" });
    return;
  }
  if (request.telegramUser) {
    sendJson(response, 409, { error: "Ви вже увійшли через Telegram" });
    return;
  }
  if (!allowTelegramLogin(request, response)) return;
  const challenge = createTelegramLoginChallenge(getVisitorId(request));
  if (!challenge) {
    sendJson(response, 503, { error: "Зараз неможливо підготувати вхід. Спробуйте пізніше." });
    return;
  }
  sendJson(response, 200, {
    botUsername: telegramLoginBotUsername,
    challenge
  });
}

async function authenticateTelegram(request, response) {
  if (!telegramLoginEnabled()) {
    sendJson(response, 503, { error: "Вхід через Telegram ще не налаштований" });
    return;
  }
  if (request.telegramUser) {
    sendJson(response, 409, { error: "Спочатку вийдіть із поточного Telegram-профілю" });
    return;
  }
  if (!allowTelegramLogin(request, response)) return;

  let client;
  let transactionStarted = false;
  try {
    const payload = JSON.parse(await readBody(request));
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      !consumeTelegramLoginChallenge(payload.challenge, getVisitorId(request))) {
      sendJson(response, 400, { error: "Спробу входу завершено. Почніть ще раз." });
      return;
    }

    const { verifyTelegramLogin } = await import("./telegram-login.mjs");
    const telegramUser = verifyTelegramLogin(payload.auth, TELEGRAM_BOT_TOKEN);
    if (!telegramUser) {
      sendJson(response, 401, { error: "Не вдалося підтвердити обліковий запис Telegram" });
      return;
    }

    client = await databasePool.connect();
    await client.query("BEGIN");
    transactionStarted = true;
    const userResult = await client.query(`
      INSERT INTO users (telegram_id, username, first_name, visitor_id)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (telegram_id) DO UPDATE SET
        username = EXCLUDED.username,
        first_name = EXCLUDED.first_name,
        visitor_id = COALESCE(users.visitor_id, EXCLUDED.visitor_id),
        updated_at = now()
      RETURNING telegram_id::text AS telegram_id, first_name, username, visitor_id
    `, [telegramUser.telegramId, telegramUser.username, telegramUser.firstName, getVisitorId(request)]);
    const user = userResult.rows[0];
    const sessionToken = crypto.randomBytes(32).toString("hex");
    const sessionTokenHash = crypto.createHash("sha256").update(sessionToken).digest("hex");
    await client.query("DELETE FROM auth_sessions WHERE expires_at <= now()");
    await client.query(`
      INSERT INTO auth_sessions (token_hash, telegram_id, expires_at)
      VALUES ($1, $2, now() + ($3 * interval '1 second'))
    `, [sessionTokenHash, user.telegram_id, telegramSessionDurationSeconds]);
    await client.query("COMMIT");
    transactionStarted = false;

    setVisitorCookie(response, user.visitor_id);
    setTelegramSessionCookie(response, sessionToken);
    sendJson(response, 200, {
      enabled: true,
      authenticated: true,
      accountId: user.telegram_id,
      firstName: user.first_name,
      username: user.username
    });
  } catch (error) {
    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        reportCriticalError(rollbackError, "telegram-login-rollback");
      }
    }
    if (error.code === "23505" && error.constraint === "users_visitor_id_unique") {
      sendJson(response, 409, { error: "Цей профіль браузера вже прив’язаний до іншого акаунта Telegram. Спочатку вийдіть із нього." });
      return;
    }
    if (error instanceof SyntaxError) {
      sendJson(response, 400, { error: "Некоректні дані входу через Telegram" });
      return;
    }
    if (error.message === "Повідомлення завелике") {
      sendJson(response, 413, { error: error.message });
      return;
    }
    reportCriticalError(error, "telegram-login");
    sendJson(response, 500, { error: "Не вдалося увійти через Telegram" });
  } finally {
    if (client) client.release();
  }
}

async function logoutTelegram(request, response) {
  if (!request.telegramUser) {
    sendJson(response, 401, { error: "Ви не увійшли через Telegram" });
    return;
  }
  const token = parseCookies(request)[telegramSessionCookieName];
  if (databasePool && /^[a-f0-9]{64}$/.test(token || "")) {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await databasePool.query("DELETE FROM auth_sessions WHERE token_hash = $1", [tokenHash]);
  }
  clearTelegramSessionCookie(response);
  setVisitorCookie(response, crypto.randomBytes(16).toString("hex"));
  sendJson(response, 200, { authenticated: false });
}

async function handleAccountData(request, response, action) {
  if (!request.telegramUser) {
    sendJson(response, 401, { error: "Увійдіть через Telegram, щоб синхронізувати дані." });
    return;
  }
  if (!databasePool) {
    sendJson(response, 503, { error: "Синхронізація даних тимчасово недоступна." });
    return;
  }

  if (action === "read") {
    try {
      const result = await databasePool.query(
        "SELECT storage_key, value FROM user_storage WHERE telegram_id = $1",
        [request.telegramUser.telegramId]
      );
      sendJson(response, 200, { snapshot: Object.fromEntries(result.rows.map((row) => [row.storage_key, row.value])) });
    } catch (error) {
      reportCriticalError(error, "account-data-read");
      sendJson(response, 500, { error: "Не вдалося завантажити дані акаунта." });
    }
    return;
  }

  let client;
  let transactionStarted = false;
  try {
    const payload = JSON.parse(await readBody(request, maxUserDataBodySize));
    client = await databasePool.connect();
    await client.query("BEGIN");
    transactionStarted = true;
    await client.query(
      "SELECT telegram_id FROM users WHERE telegram_id = $1 FOR UPDATE",
      [request.telegramUser.telegramId]
    );

    if (action === "merge") {
      const incoming = validateUserStorageSnapshot(payload?.snapshot);
      const result = await client.query(
        "SELECT storage_key, value FROM user_storage WHERE telegram_id = $1",
        [request.telegramUser.telegramId]
      );
      const existing = Object.fromEntries(result.rows.map((row) => [row.storage_key, row.value]));
      const merged = validateUserStorageSnapshot(mergeUserStorage(existing, incoming));
      for (const [key, value] of Object.entries(merged)) {
        await client.query(`
          INSERT INTO user_storage (telegram_id, storage_key, value)
          VALUES ($1, $2, $3)
          ON CONFLICT (telegram_id, storage_key) DO UPDATE SET
            value = EXCLUDED.value,
            updated_at = now()
        `, [request.telegramUser.telegramId, key, value]);
      }
      await client.query("COMMIT");
      transactionStarted = false;
      sendJson(response, 200, { snapshot: merged });
      return;
    }

    if (!Array.isArray(payload?.changes) || payload.changes.length > 100) {
      throw new TypeError("Некоректний перелік змін сховища.");
    }
    const changes = new Map();
    let totalSize = 0;
    for (const change of payload.changes) {
      if (!change || typeof change !== "object" || !isUserStorageKey(change.key) ||
        typeof change.deleted !== "boolean" ||
        (!change.deleted && typeof change.value !== "string")) {
        throw new TypeError("Некоректна зміна сховища користувача.");
      }
      totalSize += change.key.length + (typeof change.value === "string" ? change.value.length : 0);
      if (totalSize > 5_000_000) throw new RangeError("Дані користувача завеликі.");
      changes.set(change.key, change);
    }
    validateUserStorageSnapshot(Object.fromEntries(
      [...changes.values()].filter((change) => !change.deleted).map((change) => [change.key, change.value])
    ));

    for (const change of changes.values()) {
      if (change.deleted) {
        await client.query(
          "DELETE FROM user_storage WHERE telegram_id = $1 AND storage_key = $2",
          [request.telegramUser.telegramId, change.key]
        );
      } else {
        await client.query(`
          INSERT INTO user_storage (telegram_id, storage_key, value)
          VALUES ($1, $2, $3)
          ON CONFLICT (telegram_id, storage_key) DO UPDATE SET
            value = EXCLUDED.value,
            updated_at = now()
        `, [request.telegramUser.telegramId, change.key, change.value]);
      }
    }
    await client.query("COMMIT");
    transactionStarted = false;
    sendJson(response, 200, { saved: changes.size });
  } catch (error) {
    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        reportCriticalError(rollbackError, "account-data-rollback");
      }
    }
    if (error instanceof SyntaxError || error instanceof TypeError) {
      sendJson(response, 400, { error: error.message || "Некоректні дані акаунта." });
      return;
    }
    if (error instanceof RangeError || error.message === "Повідомлення завелике") {
      sendJson(response, 413, { error: error.message });
      return;
    }
    reportCriticalError(error, "account-data-write");
    sendJson(response, 500, { error: "Не вдалося зберегти дані акаунта." });
  } finally {
    if (client) client.release();
  }
}

function isValidTelegramWebhookSecret(request) {
  if (!telegramWebhookSecret) return false;
  const received = request.headers["x-telegram-bot-api-secret-token"];
  if (typeof received !== "string" || received.length !== telegramWebhookSecret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(telegramWebhookSecret));
}

function analyticsPeriodSummary(days) {
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - index);
    return date.toISOString().slice(0, 10);
  });
  const visitors = new Set();
  const summary = { views: 0, newVisitors: 0, returningVisitors: 0, testStarts: 0, testsCompleted: 0, questionsAnswered: 0 };
  for (const date of dates) {
    const daily = analyticsDay(date);
    summary.views += daily.views || 0;
    summary.newVisitors += daily.newVisitors || 0;
    summary.returningVisitors += daily.returningVisitors || 0;
    summary.testStarts += daily.testStarts || 0;
    summary.testsCompleted += daily.testsCompleted || 0;
    summary.questionsAnswered += daily.questionsAnswered || 0;
    for (const visitorId of daily.visitors || []) visitors.add(visitorId);
  }
  return { ...summary, uniqueVisitors: visitors.size };
}

function formatAnalyticsSummary(title, summary) {
  return [
    `Статистика Roadwise: ${title}`,
    `Відвідування: ${summary.views}`,
    `Унікальні відвідувачі: ${summary.uniqueVisitors}`,
    `Нові користувачі: ${summary.newVisitors}`,
    `Повторні відвідування: ${summary.returningVisitors}`,
    `Почато тестів: ${summary.testStarts}`,
    `Завершено тестів: ${summary.testsCompleted}`,
    `Відповідей у завершених тестах: ${summary.questionsAnswered}`
  ].join("\n");
}

function telegramCommandReply(command) {
  if (command === "/today") return formatAnalyticsSummary("сьогодні (UTC)", analyticsPeriodSummary(1));
  if (command === "/week") return formatAnalyticsSummary("останні 7 днів (UTC)", analyticsPeriodSummary(7));
  if (command === "/visits") {
    return formatAnalyticsSummary("за весь час", {
      views: analytics.totalPageViews,
      uniqueVisitors: analytics.totalUniqueVisitors,
      newVisitors: analytics.totalUniqueVisitors,
      returningVisitors: analytics.totalReturningVisitors,
      testStarts: analytics.totalTestStarts,
      testsCompleted: analytics.totalTestsCompleted,
      questionsAnswered: analytics.totalQuestionsAnswered
    });
  }
  return "Команди статистики:\n/today - сьогодні\n/week - останні 7 днів\n/visits - за весь час";
}

async function sendTelegramMessage(chatId, text) {
  const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) })
  });
  if (!telegramResponse.ok) throw new Error(`Telegram API: ${await telegramResponse.text()}`);
}

async function notifyLeaderboardNameTelegram(visitorId) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.error("Leaderboard name notification skipped: Telegram is not configured");
    return;
  }
  pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
  const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
  if (!telegramLimit.allowed) {
    console.error(`Leaderboard name notification skipped: Telegram rate limit exceeded, retry in ${telegramLimit.retryAfter}s`);
    return;
  }
  try {
    await sendTelegramMessage(TELEGRAM_CHAT_ID, [
      "👤 Користувач додав ім’я до рейтингу Roadwise",
      telegramVisitorIdentity(visitorId)
    ].join("\n\n"));
  } catch (error) {
    console.error("Leaderboard name Telegram notification failed:", errorDetails(error));
  }
}

async function notifyTargetedSurveyTelegram(text) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.error("Survey notification skipped: Telegram is not configured");
    return;
  }
  if (!allowTargetedSurveyTelegram()) return;
  try {
    await sendTelegramMessage(TELEGRAM_CHAT_ID, text);
  } catch (error) {
    console.error("Survey Telegram notification failed:", errorDetails(error));
  }
}

async function handleTelegramWebhook(request, response) {
  if (!isValidTelegramWebhookSecret(request)) {
    response.writeHead(401);
    response.end();
    return;
  }
  try {
    const update = JSON.parse(await readBody(request));
    const message = update?.message;
    const chatId = message?.chat?.id;
    const command = message?.text?.trim().split(/\s+/, 1)[0]?.replace(/@[^\s]+$/, "").toLowerCase();
    if (chatId !== undefined && String(chatId) === String(TELEGRAM_CHAT_ID) && command?.startsWith("/")) {
      await sendTelegramMessage(chatId, telegramCommandReply(command));
    }
    sendJson(response, 200, { ok: true });
  } catch (error) {
    console.error("Telegram webhook error:", errorDetails(error));
    sendJson(response, 400, { ok: false });
  }
}

async function configureTelegramWebhook() {
  if (!TELEGRAM_BOT_TOKEN || !telegramWebhookUrl || !telegramWebhookSecret) return;
  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: telegramWebhookUrl, secret_token: telegramWebhookSecret, allowed_updates: ["message"] })
    });
    if (!telegramResponse.ok) throw new Error(await telegramResponse.text());
    console.log("Telegram webhook configured");
  } catch (error) {
    console.error("Telegram webhook configuration failed:", errorDetails(error));
  }
}

function errorDetails(error) {
  return error instanceof Error ? `${error.name}: ${error.message}\n${error.stack || ""}` : String(error);
}

async function reportCriticalError(error, context = "server") {
  const details = errorDetails(error).slice(0, 3000);
  const alertKey = `${context}:${details.split("\n")[0]}`;
  const lastSentAt = lastCriticalAlert.get(alertKey) || 0;
  if (Date.now() - lastSentAt < criticalAlertCooldownMs) return;
  lastCriticalAlert.set(alertKey, Date.now());
  const text = `🚨 Критична помилка Roadwise\nКонтекст: ${context}\nЧас: ${new Date().toISOString()}\n\n${details}`;
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.error("Critical alert skipped: Telegram is not configured", text);
    return;
  }
  pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
  const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
  if (!telegramLimit.allowed) {
    console.error(`Critical alert skipped: Telegram rate limit exceeded, retry in ${telegramLimit.retryAfter}s`);
    return;
  }
  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: text.slice(0, 4000) })
    });
    if (!telegramResponse.ok) console.error("Critical Telegram alert failed:", await telegramResponse.text());
  } catch (alertError) {
    console.error("Critical Telegram alert request failed:", errorDetails(alertError));
  }
}

function clientErrorPayload(payload) {
  if (!payload || typeof payload !== "object") return null;
  const message = typeof payload.message === "string" ? payload.message.trim().slice(0, 1000) : "";
  const stack = typeof payload.stack === "string" ? payload.stack.trim().slice(0, 2000) : "";
  const url = typeof payload.url === "string" ? payload.url.slice(0, 500) : "";
  return message ? { message, stack, url } : null;
}

async function reportClientError(request, response) {
  try {
    const payload = clientErrorPayload(JSON.parse(await readBody(request)));
    if (!payload) {
      sendJson(response, 400, { error: "Некоректні дані помилки" });
      return;
    }
    await reportCriticalError({ name: "ClientError", message: `${payload.message}\nURL: ${payload.url}\n${payload.stack}` }, "browser");
    sendJson(response, 204, null);
  } catch (error) {
    await reportCriticalError(error, "client-error-endpoint");
    sendJson(response, error.message === "Повідомлення завелике" ? 413 : 400, { error: "Не вдалося обробити помилку" });
  }
}

async function reportQuestion(request, response) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    sendJson(response, 503, { error: "Telegram ще не налаштований на сервері" });
    return;
  }
  try {
    pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
    const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
    if (!telegramLimit.allowed) {
      rejectRateLimitedRequest(response, telegramLimit.retryAfter);
      return;
    }
    const payload = JSON.parse(await readBody(request));
    const question = payload.question;
    if (!payload.message?.trim() || !question?.id || !question?.text || !question?.topic) {
      sendJson(response, 400, { error: "Заповніть опис помилки" });
      return;
    }
    const visitorId = getVisitorId(request);
    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: telegramText({ ...payload, message: payload.message.trim(), visitorId }).slice(0, 4000) })
    });
    if (!telegramResponse.ok) {
      const telegramBody = await telegramResponse.text();
      let telegramDescription = "Telegram не прийняв повідомлення";
      try {
        telegramDescription = JSON.parse(telegramBody).description || telegramDescription;
      } catch {
        // Keep the generic message when Telegram returns a non-JSON response.
      }
      console.error("Telegram API error:", telegramDescription);
      sendJson(response, 502, { error: telegramDescription });
      return;
    }
    sendJson(response, 200, { ok: true });
  } catch (error) {
    const status = error.message === "Повідомлення завелике" ? 413 : error instanceof SyntaxError ? 400 : 502;
    sendJson(response, status, { error: error.message || "Помилка підключення до Telegram" });
  }
}

async function reportVisitorThanksReaction(request, response) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    sendJson(response, 503, { error: "Telegram ще не налаштований на сервері" });
    return;
  }
  const visitorId = getVisitorId(request);
  if (visitorId !== thankedVisitorId) {
    sendJson(response, 403, { error: "Недоступно" });
    return;
  }
  try {
    const payload = JSON.parse(await readBody(request));
    const action = payload?.action === "please" ? "Будь ласка" : payload?.action === "close" ? "Закрито" : null;
    if (!action) {
      sendJson(response, 400, { error: "Некоректна реакція" });
      return;
    }
    pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
    const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
    if (!telegramLimit.allowed) {
      rejectRateLimitedRequest(response, telegramLimit.retryAfter);
      return;
    }
    await sendTelegramMessage(TELEGRAM_CHAT_ID, `Реакція відвідувача на подяку: ${action}\n\n${telegramVisitorIdentity(visitorId)}`);
    response.setHeader("Set-Cookie", `${visitorThanksReactionCookieName}=1; Max-Age=31536000; Path=/; SameSite=Lax; HttpOnly`);
    sendJson(response, 204, null);
  } catch (error) {
    sendJson(response, error.message === "Повідомлення завелике" ? 413 : 502, { error: "Не вдалося надіслати реакцію" });
  }
}

async function submitFeedback(request, response) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    sendJson(response, 503, { error: "Telegram ще не налаштований на сервері" });
    return;
  }
  try {
    const payload = JSON.parse(await readBody(request));
    const message = typeof payload.message === "string" ? payload.message.trim().slice(0, 2000) : "";
    const contact = typeof payload.contact === "string" ? payload.contact.trim().slice(0, 200) : "";
    if (!message) {
      sendJson(response, 400, { error: "Напишіть ваше повідомлення" });
      return;
    }
    pruneRateLimitStore(telegramRateLimit, telegramRateLimitWindowMs);
    const telegramLimit = consumeRateLimit(telegramRateLimit, "global", telegramRateLimitMax, telegramRateLimitWindowMs);
    if (!telegramLimit.allowed) {
      rejectRateLimitedRequest(response, telegramLimit.retryAfter);
      return;
    }
    const visitorId = getVisitorId(request);
    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: feedbackText({ message, contact, visitorId }).slice(0, 4000) })
    });
    if (!telegramResponse.ok) {
      console.error("Telegram feedback error:", await telegramResponse.text());
      sendJson(response, 502, { error: "Telegram не прийняв повідомлення" });
      return;
    }
    sendJson(response, 200, { ok: true });
  } catch (error) {
    const status = error.message === "Повідомлення завелике" ? 413 : error instanceof SyntaxError ? 400 : 502;
    sendJson(response, status, { error: error.message || "Не вдалося надіслати повідомлення" });
  }
}

function isTargetedSurveyEligible(visitorId, visitor) {
  const activeDays = Object.values(analytics.daily).filter((day) => day.visitors?.includes(visitorId)).length;
  return visitor.testsCompleted >= 12 || activeDays >= 3;
}

function targetedSurveyTestRequest(request) {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (url.searchParams.get("survey-test") !== "1") return { requested: false };
  const localHosts = new Set(["localhost", "127.0.0.1"]);
  let hostIsLocal = false;
  let originIsLocal = !request.headers.origin;
  try {
    hostIsLocal = localHosts.has(new URL(`http://${request.headers.host}`).hostname);
    if (request.headers.origin) originIsLocal = localHosts.has(new URL(request.headers.origin).hostname);
  } catch { }
  const sessionId = url.searchParams.get("session") || "";
  const validSessionId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId);
  return { requested: true, allowed: hostIsLocal && originIsLocal && validSessionId, sessionId };
}

async function getTargetedFeedbackPrompt(request, response) {
  const visitorId = getVisitorId(request);
  setVisitorCookie(response, visitorId);
  const testRequest = targetedSurveyTestRequest(request);
  if (testRequest.requested && !testRequest.allowed) {
    sendJson(response, 403, { error: "Тестовий режим доступний лише локально" });
    return;
  }
  if (excludedAnalyticsVisitors.has(visitorId) && !testRequest.requested) {
    sendJson(response, 200, { show: false });
    return;
  }
  const now = new Date().toISOString();
  const visitor = visitorRecord(visitorId, now);
  let survey = visitor.feedbackSurvey;
  let surveyChanged = false;
  if (testRequest.requested && survey.testSessionId !== testRequest.sessionId) {
    survey = {
      status: "in_progress",
      answers: [],
      version: targetedSurveyVersion,
      testSessionId: testRequest.sessionId
    };
    visitor.feedbackSurvey = survey;
    surveyChanged = true;
  }
  if (survey.status === "in_progress" && survey.version !== targetedSurveyVersion) {
    survey.answers = [];
    survey.version = targetedSurveyVersion;
    surveyChanged = true;
  }
  if (survey.status === "not_started" && isTargetedSurveyEligible(visitorId, visitor)) {
    survey.status = "in_progress";
    survey.version = targetedSurveyVersion;
    surveyChanged = true;
  }
  const shouldNotifyShown = survey.status === "in_progress" && !survey.shownNotifiedAt;
  if (shouldNotifyShown) {
    survey.shownNotifiedAt = now;
    surveyChanged = true;
  }
  if (surveyChanged) {
    visitor.lastSeen = now;
    analytics.visitors[visitorId] = visitor;
    await saveAnalytics();
  }
  if (shouldNotifyShown) {
    await notifyTargetedSurveyTelegram([
      "👀 Користувач побачив запрошення до опитування Roadwise",
      `Тестів завершено: ${visitor.testsCompleted || 0}`,
      `Відповідей: ${survey.answers.length} із ${targetedSurveyQuestions.length}`,
      telegramVisitorIdentity(visitorId)
    ].join("\n\n"));
  }
  sendJson(response, 200, {
    show: survey.status === "in_progress",
    questionIndex: survey.answers.length
  });
}

async function submitTargetedFeedback(request, response) {
  const visitorId = getVisitorId(request);
  const testRequest = targetedSurveyTestRequest(request);
  try {
    const payload = JSON.parse(await readBody(request));
    const questionIndex = Number.isInteger(payload.questionIndex) ? payload.questionIndex : -1;
    const question = targetedSurveyQuestions[questionIndex];
    const answer = typeof payload.answer === "string" ? payload.answer.trim().slice(0, 1000) : "";
    if (testRequest.requested && !testRequest.allowed) {
      sendJson(response, 403, { error: "Тестовий режим доступний лише локально" });
      return;
    }
    const visitor = analytics.visitors[visitorId];
    const survey = visitor?.feedbackSurvey;
    if (!question || !answer || survey?.status !== "in_progress" || survey.version !== targetedSurveyVersion || (testRequest.requested && survey.testSessionId !== testRequest.sessionId) || questionIndex !== survey.answers.length) {
      sendJson(response, 400, { error: "Некоректна або вже надіслана відповідь" });
      return;
    }
    if (question.options && !question.options.includes(answer) && !(question.other && answer.startsWith("Інше: ") && answer.slice(7).trim())) {
      sendJson(response, 400, { error: "Оберіть відповідь зі списку" });
      return;
    }
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
      sendJson(response, 503, { error: "Telegram ще не налаштований на сервері" });
      return;
    }
    if (!allowTargetedSurveyTelegram(response)) return;
    const telegramText = [
      `📝 Опитування Roadwise: ${questionIndex + 1}/${targetedSurveyQuestions.length}`,
      `Питання: ${question.title}`,
      `Відповідь: ${answer}`,
      telegramVisitorIdentity(visitorId)
    ].join("\n\n");
    await sendTelegramMessage(TELEGRAM_CHAT_ID, telegramText);
    survey.answers.push(answer);
    if (survey.answers.length === targetedSurveyQuestions.length) survey.status = "complete";
    visitor.lastSeen = new Date().toISOString();
    analytics.visitors[visitorId] = visitor;
    await saveAnalytics();
    sendJson(response, 200, { ok: true, complete: survey.status === "complete", questionIndex: survey.answers.length });
  } catch (error) {
    const status = error.message === "Повідомлення завелике" ? 413 : error instanceof SyntaxError ? 400 : 502;
    sendJson(response, status, { error: error.message || "Не вдалося надіслати пропозицію" });
  }
}

async function dismissTargetedFeedback(request, response) {
  const visitorId = getVisitorId(request);
  const testRequest = targetedSurveyTestRequest(request);
  if (testRequest.requested) {
    if (!testRequest.allowed) {
      sendJson(response, 403, { error: "Тестовий режим доступний лише локально" });
      return;
    }
  }
  const visitor = analytics.visitors[visitorId];
  const survey = visitor?.feedbackSurvey;
  if (survey?.status === "in_progress" && !survey.closedNotifiedAt && (!testRequest.requested || survey.testSessionId === testRequest.sessionId)) {
    survey.status = "dismissed";
    survey.closedNotifiedAt = new Date().toISOString();
    await saveAnalytics();
    await notifyTargetedSurveyTelegram([
      "✖️ Користувач закрив незавершене опитування Roadwise",
      `Відповідей до закриття: ${survey.answers.length} із ${targetedSurveyQuestions.length}`,
      telegramVisitorIdentity(visitorId)
    ].join("\n\n"));
  }
  sendJson(response, 204, null);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function seoPageHtml(pathname, title, description, content) {
  const canonical = `https://roadwise.in.ua${pathname}`;
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url: canonical,
    inLanguage: "uk-UA",
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: "https://roadwise.in.ua/images/roadwise-social.png",
      width: 1200,
      height: 630
    },
    isPartOf: { "@type": "WebSite", name: "Roadwise", url: "https://roadwise.in.ua/" }
  }).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="uk-UA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta property="og:locale" content="uk_UA">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Roadwise">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="https://roadwise.in.ua/images/roadwise-social.png">
  <meta property="og:image:secure_url" content="https://roadwise.in.ua/images/roadwise-social.png">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Roadwise — безкоштовні онлайн-тести ПДР України">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="https://roadwise.in.ua/images/roadwise-social.png">
  <meta name="twitter:image:alt" content="Roadwise — безкоштовні онлайн-тести ПДР України">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" type="image/png" href="/favicon.svg">
  <link rel="stylesheet" href="/seo.css">
  <title>${escapeHtml(title)}</title>
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <header class="seo-header"><a class="seo-brand" href="/">Roadwise</a><nav aria-label="Основна навігація"><a href="/temy/">Теми</a><a href="/bilety/">Білети</a><a href="/kategorii/">Категорії</a></nav></header>
  <main class="seo-main">
    <nav class="seo-breadcrumbs" aria-label="Навігаційний ланцюжок"><a href="/">Головна</a><span aria-hidden="true">/</span><span>${escapeHtml(title)}</span></nav>
    <article><h1>${escapeHtml(title)}</h1>${content}
      <aside class="seo-cta"><strong>Почни підготовку вже зараз</strong><p>Тести ПДР України доступні безкоштовно, без реєстрації та без реклами.</p><a class="seo-button" href="/">Відкрити тренажер</a></aside>
    </article>
  </main>
  <footer class="seo-footer"><a href="/">Roadwise — тести ПДР України</a><a href="/temy/">Усі теми</a><a href="/bilety/">Тести за білетами</a></footer>
</body>
</html>`;
}

function seoTopicEntries() {
  return loadTopicIndex()
    .filter((entry) => AVAILABLE_TOPICS.includes(entry.file.replace(/\.json$/, "")))
    .map((entry) => ({ ...entry, id: entry.file.replace(/\.json$/, "") }));
}

function seoTopicLabel(entry) {
  return entry.topic.replace(/^\s*\d+(?:\.\d+)*\.?\s*/, "").trim();
}

function seoTopicLink(entry) {
  return `<a class="seo-card" href="/temy/${encodeURIComponent(entry.id)}/"><span>${escapeHtml(seoTopicLabel(entry))}</span><small>${entry.count} питань</small></a>`;
}

function seoCategoryLinks() {
  return Object.entries(SEO_CATEGORIES).map(([key, category]) =>
    `<a class="seo-card" href="/kategorii/${category.slug}/"><span>Категорія ${escapeHtml(category.label)}</span><small>Підготовка до іспиту</small></a>`
  ).join("");
}

function handleSeoRequest(request, response, requestPath) {
  if (request.method !== "GET") return false;
  if (requestPath === "/sitemap.xml") {
    try {
      const topicEntries = seoTopicEntries();
      const urls = [
        ...SEO_STATIC_PATHS,
        ...Object.values(SEO_CATEGORIES).map((category) => `/kategorii/${category.slug}/`),
        ...topicEntries.map((entry) => `/temy/${entry.id}/`)
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>https://roadwise.in.ua${url}</loc></url>`).join("\n")}\n</urlset>`;
      response.writeHead(200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" });
      response.end(xml);
    } catch (error) {
      reportCriticalError(error, "seo-sitemap");
      sendJson(response, 500, { error: "Не вдалося сформувати карту сайту" });
    }
    return true;
  }

  const knownRoute = requestPath === "/pdr-test" || requestPath === "/temy" || requestPath === "/bilety" || requestPath === "/kategorii" ||
    requestPath === "/znaky" || requestPath === "/znaky-zaboronni" || requestPath === "/huzhovyi-transport" ||
    /^\/kategorii\/[a-z]$/.test(requestPath) || /^\/temy\/[a-z0-9-]+$/.test(requestPath);
  if (knownRoute) {
    response.writeHead(301, { Location: `${requestPath}/` });
    response.end();
    return true;
  }

  const topicPathMatch = requestPath.match(/^\/temy\/([a-z0-9-]+)\/$/);
  const categoryPathMatch = requestPath.match(/^\/kategorii\/([a-z])\/$/);
  const knownSeoPath = SEO_STATIC_PATHS.includes(requestPath) || Boolean(topicPathMatch) || Boolean(categoryPathMatch);
  if (!knownSeoPath) return false;

  try {
    let title;
    let description;
    let content;
    const topicEntries = seoTopicEntries();
    if (topicPathMatch) {
      const entry = topicEntries.find((topic) => topic.id === topicPathMatch[1]);
      if (!entry) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Not found");
        return true;
      }
      const label = seoTopicLabel(entry);
      title = `Тести ПДР: ${label.toLocaleLowerCase("uk-UA")} онлайн`;
      description = `Пройди онлайн-тести ПДР за темою «${label}»: ${entry.count} питань для підготовки до теоретичного іспиту водія. Безкоштовно, без реєстрації та реклами.`;
      content = `<p class="seo-lead">Тренуйся за темою «${escapeHtml(label)}» у зручному темпі. У розділі доступно ${entry.count} питань; правильні відповіді та помилки допоможуть повторити матеріал перед теоретичним іспитом.</p><p>Тренажер охоплює офіційні розділи правил дорожнього руху й тематичні добірки. Прогрес тестів зберігається локально у браузері, тож створювати обліковий запис не потрібно.</p><p><a href="/temy/">Переглянути всі теми ПДР</a> · <a href="/bilety/">Перейти до тестів за білетами</a></p>`;
    } else if (categoryPathMatch) {
      const categoryKey = categoryPathMatch[1];
      const category = SEO_CATEGORIES[categoryKey];
      if (!category) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Not found");
        return true;
      }
      const categoryEntries = topicEntries.filter((entry) => RANDOM_TEST_CATEGORIES[categoryKey].topicIds.includes(entry.id));
      const count = categoryEntries.reduce((total, entry) => total + entry.count, 0);
      title = `Тести ПДР категорії ${category.label} онлайн`;
      description = `Безкоштовні тести ПДР для категорії ${category.label}: питання про ${category.name}, додаткові теми та підготовка до теоретичного іспиту. Без реєстрації й реклами.`;
      content = `<p class="seo-lead">${escapeHtml(category.description)} На сайті зібрано ${count} додаткових тематичних питань для цієї категорії.</p><h2>Що повторити</h2><p>Додаткові питання розподілені за темами: загальні вимоги, будова й терміни, юридична відповідальність та безпека. Також можна пройти білети або випадковий тест із загальних і категорійних питань.</p><div class="seo-card-grid">${categoryEntries.map(seoTopicLink).join("")}</div><p><a href="/kategorii/">Інші категорії посвідчень</a> · <a href="/bilety/">Білети ПДР</a></p>`;
    } else if (requestPath === "/pdr-test/") {
      title = "Безкоштовні тести ПДР України онлайн";
      description = "Онлайн-тести ПДР для підготовки до теоретичного іспиту водія: за темами, білетами та категоріями. Безкоштовно, без реєстрації та реклами.";
      content = `<p class="seo-lead">Roadwise — онлайн-тренажер для підготовки до теоретичного іспиту з правил дорожнього руху України. Вибирай тренування за темами, проходь білети або перевіряй себе випадковим тестом.</p><h2>Підготовка без зайвих кроків</h2><ul><li>Безкоштовний доступ до тренувань.</li><li>Не потрібно реєструватися чи створювати профіль.</li><li>На сайті немає реклами.</li><li>Доступні питання за темами, білетами та категоріями посвідчення.</li></ul><h2>Обери формат</h2><div class="seo-card-grid"><a class="seo-card" href="/temy/"><span>Тести ПДР за темами</span><small>Вивчай правила розділ за розділом</small></a><a class="seo-card" href="/bilety/"><span>Тести за білетами</span><small>Перевір знання у форматі іспиту</small></a><a class="seo-card" href="/kategorii/"><span>Категорії A, B, C, D, E, T</span><small>Питання для потрібного посвідчення</small></a></div>`;
    } else if (requestPath === "/temy/") {
      title = "Усі теми ПДР України — тести онлайн";
      description = `Каталог із ${topicEntries.length} доступних тем ПДР: правила дорожнього руху, перехрестя, дорожні знаки, безпека й питання категорій. Безкоштовне тренування онлайн.`;
      content = `<p class="seo-lead">Обирай тему та проходь питання окремо, щоб послідовно повторювати правила дорожнього руху України. У каталозі ${topicEntries.length} доступних тем; у кожній показана кількість питань.</p><div class="seo-card-grid">${topicEntries.map(seoTopicLink).join("")}</div>`;
    } else if (requestPath === "/bilety/") {
      title = "Тести ПДР за білетами онлайн";
      description = "Проходь онлайн-білети ПДР України для підготовки до теоретичного іспиту. Обери категорію посвідчення та тренуйся безкоштовно, без реєстрації й реклами.";
      content = `<p class="seo-lead">Тренуйся у форматі білетів ПДР: обирай категорію посвідчення та проходь білети у власному темпі. Питання охоплюють загальні правила й додаткові теми відповідної категорії.</p><h2>Доступні категорії</h2><div class="seo-card-grid">${seoCategoryLinks()}</div><p>Для швидкого повторення можна вибрати не білет, а окрему тему з <a href="/temy/">каталогу тем ПДР</a>.</p>`;
    } else if (requestPath === "/kategorii/") {
      title = "Тести ПДР за категоріями водійських посвідчень";
      description = "Підготовка до теоретичного іспиту ПДР для категорій A, B, C, D, BE та T. Обери потрібну категорію та тренуйся безкоштовно.";
      content = `<p class="seo-lead">Для різних категорій посвідчення є додаткові тематичні питання. Вибери потрібну категорію, щоб побачити її теми й перейти до підготовки.</p><div class="seo-card-grid">${seoCategoryLinks()}</div><p>Базові правила дорожнього руху спільні для всіх водіїв. Повторюй їх у <a href="/temy/">тестах за темами</a> або проходь <a href="/bilety/">білети ПДР</a>.</p>`;
    } else if (requestPath === "/znaky/") {
      const signEntries = topicEntries.filter((entry) => /^35-|^36-/.test(entry.id));
      title = "Дорожні знаки України — тести ПДР онлайн";
      description = "Тести з дорожніх знаків України: попереджувальні, пріоритету, заборонні, наказові, інформаційні знаки, таблички та дорожня розмітка.";
      content = `<p class="seo-lead">Повторюй дорожні знаки й розмітку за окремими темами: від попереджувальних знаків до правил пріоритету та інформаційних позначень.</p><div class="seo-card-grid">${signEntries.map(seoTopicLink).join("")}</div><p>Окремо доступні <a href="/znaky-zaboronni/">тести на заборонні дорожні знаки</a>.</p>`;
    } else if (requestPath === "/znaky-zaboronni/") {
      const entry = topicEntries.find((topic) => topic.id === "35-3-zaboronni-znaky");
      if (!entry) throw new Error("Тема заборонних знаків відсутня в доступному каталозі");
      title = "Заборонні дорожні знаки — тести ПДР онлайн";
      description = `Тренувальні тести з теми «Заборонні знаки» ПДР України: ${entry.count} питань для підготовки до іспиту водія.`;
      content = `<p class="seo-lead">Перевір знання заборонних дорожніх знаків України та повтори правила їх дії. У тематичному тренуванні доступно ${entry.count} питань.</p><p>Для повної підготовки переглянь також <a href="/znaky/">тести з усіх дорожніх знаків і розмітки</a> або <a href="/temy/">повний каталог тем ПДР</a>.</p>${seoTopicLink(entry)}`;
    } else {
      const entry = topicEntries.find((topic) => topic.id === "07-vymohy-do-osib-yaki-keruyut-huzhovym-transportom-i-pohonychiv-tvaryn");
      if (!entry) throw new Error("Тема гужового транспорту відсутня в доступному каталозі");
      title = "Гужовий транспорт і гужовий віз у ПДР — тести онлайн";
      description = `Вимоги ПДР до осіб, які керують гужовим транспортом (гужовим возом), і погоничів тварин. Тренувальні питання онлайн: ${entry.count} питань.`;
      content = `<p class="seo-lead">Підготуйся до питань ПДР про гужовий транспорт (гужовий віз) і погоничів тварин. У цій темі розглядаються відповідні вимоги правил дорожнього руху; для тренування доступно ${entry.count} питань.</p><p>Гужовий транспорт є окремою темою серед вимог до учасників дорожнього руху. Також можна повторити <a href="/temy/">інші теми ПДР</a> та пройти <a href="/bilety/">тести за білетами</a>.</p>${seoTopicLink(entry)}`;
    }

    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store, no-cache, must-revalidate" });
    response.end(versionHtmlAssetReferences(seoPageHtml(requestPath, title, description, content)));
  } catch (error) {
    reportCriticalError(error, "seo-page");
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Не вдалося сформувати SEO-сторінку");
  }
  return true;
}

function versionHtmlAssetReferences(html) {
  const assetExtensions = new Set([".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".woff", ".woff2"]);
  return html.replace(/\b(src|href)=(["'])([^"']+)\2/gi, (match, attribute, quote, reference) => {
    let assetUrl;
    try {
      assetUrl = new URL(reference, "http://roadwise.local");
    } catch {
      return match;
    }
    if (assetUrl.origin !== "http://roadwise.local" || !assetExtensions.has(path.extname(assetUrl.pathname).toLowerCase())) return match;
    if (assetUrl.pathname.startsWith("/assets/") || assetUrl.pathname.startsWith("/dist-test/assets/")) return match;

    let relativePath;
    try {
      const pathname = decodeURIComponent(assetUrl.pathname);
      relativePath = pathname.replace(/^\/+/, "");
    } catch {
      return match;
    }
    const assetPath = path.resolve(root, relativePath);
    const pathFromRoot = path.relative(root, assetPath);
    if (pathFromRoot === ".." || pathFromRoot.startsWith(`..${path.sep}`) || path.isAbsolute(pathFromRoot) ||
      !fs.existsSync(assetPath) || fs.statSync(assetPath).isDirectory()) return match;

    const version = crypto.createHash("sha256").update(fs.readFileSync(assetPath)).digest("hex").slice(0, 12);
    assetUrl.searchParams.set("v", version);
    return `${attribute}=${quote}${assetUrl.pathname}${assetUrl.search}${assetUrl.hash}${quote}`;
  });
}

function serveStatic(request, response) {
  let requestedPath;
  try {
    requestedPath = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  } catch (error) {
    reportCriticalError(error, "static-path");
    response.writeHead(400); response.end("Bad request"); return;
  }
  if (requestedPath.includes("\\") || requestedPath.split("/").some((part) => part.startsWith("."))) {
    response.writeHead(404); response.end("Not found"); return;
  }
  const testBuild = requestedPath.startsWith("/test/");
  const clientPath = testBuild ? requestedPath.slice("/test".length) : requestedPath;
  const instructorRoute = clientPath === "/instructors" || clientPath.startsWith("/instructors/") ||
    /^\/instructor\/[^/]+\/?$/.test(clientPath);
  const clientDir = testBuild ? "dist-test" : "dist";
  let publicDirectory = root;
  let relativePath = instructorRoute
    ? path.join(clientDir, "instructors.html")
    : clientPath === "/" || clientPath === "/index.html"
      ? path.join(clientDir, "index.html")
      : clientPath.startsWith("/assets/")
        ? path.join(clientDir, clientPath.slice(1))
        : clientPath === "/favicon.svg"
          ? path.join(clientDir, "favicon.svg")
          : null;
  if (clientPath.startsWith("/assets/")) publicDirectory = path.join(root, clientDir, "assets");
  if (relativePath === null && !testBuild) {
    if (["/analytics.html", "/analytics.css", "/analytics.js", "/seo.css", "/robots.txt"].includes(requestedPath)) {
      relativePath = requestedPath.slice(1);
    } else if (requestedPath.startsWith("/images/") && /\.(?:svg|png|jpe?g|webp)$/i.test(requestedPath)) {
      relativePath = requestedPath.slice(1);
      publicDirectory = path.join(root, "images");
    } else if (requestedPath.startsWith("/questions.by-topic/") && /\.json$/i.test(requestedPath)) {
      relativePath = requestedPath.slice(1);
      publicDirectory = questionsDir;
    }
  }
  if (relativePath === null) {
    response.writeHead(404); response.end("Not found"); return;
  }
  const filePath = path.resolve(root, relativePath);
  try {
    const realRoot = fs.realpathSync(root);
    const realFile = fs.realpathSync(filePath);
    const allowedDirectory = path.join(realRoot, path.relative(root, publicDirectory));
    const relativeFile = path.relative(allowedDirectory, realFile);
    if (relativeFile === "" || relativeFile === ".." || relativeFile.startsWith(`..${path.sep}`) || path.isAbsolute(relativeFile) || !fs.statSync(realFile).isFile()) {
      response.writeHead(404); response.end("Not found"); return;
    }
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      response.writeHead(404); response.end("Not found"); return;
    }
    console.error("Static file lookup failed:", error);
    response.writeHead(500); response.end("Internal server error"); return;
  }
  const visitorId = getVisitorId(request);
  setVisitorCookie(response, visitorId);
  response.writeHead(200, {
    "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    Expires: "0"
  });
  if (path.extname(filePath).toLowerCase() === ".html") {
    let html = fs.readFileSync(filePath, "utf8");
    if (path.basename(filePath) === "index.html") {
      const hasThanksReaction = parseCookies(request)[visitorThanksReactionCookieName] === "1";
      html = visitorId === thankedVisitorId && !hasThanksReaction
        ? html.replace('class="visitor-thanks hidden"', 'class="visitor-thanks"')
        : html;
      if (visitorId === bugReportThankedVisitorId) {
        html = html.replace('id="bug-report-thanks-modal"', 'id="bug-report-thanks-modal" data-eligible="true"');
      }
    }
    response.end(versionHtmlAssetReferences(html));
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on("error", (error) => {
    reportCriticalError(error, `static-file:${relativePath}`);
    if (!response.headersSent) response.writeHead(500);
    response.end("Internal server error");
  });
  stream.pipe(response);
}

const server = http.createServer(async (request, response) => {
  response.corsHeaders = corsHeaders(request);
  let requestPath;
  try {
    requestPath = new URL(request.url, "http://localhost").pathname.replace(/^\/roadwise/, "");
  } catch (error) {
    reportCriticalError(error, "request-path");
    sendJson(response, 400, { error: "Некоректний запит" });
    return;
  }
  const incomingVisitorId = parseCookies(request)[visitorCookieName];
  const validIncomingVisitorId = typeof incomingVisitorId === "string" && /^[a-f0-9]{32}$/.test(incomingVisitorId);
  request.visitorId = validIncomingVisitorId ? incomingVisitorId : crypto.randomBytes(16).toString("hex");
  if (request.method !== "OPTIONS" && requestPath.startsWith("/api/")) {
    try {
      await loadTelegramSession(request, response);
    } catch (error) {
      reportCriticalError(error, "telegram-session-lookup");
      sendJson(response, 503, { error: "Сесія тимчасово недоступна" });
      return;
    }
  }
  if (request.method !== "OPTIONS" && (!validIncomingVisitorId || request.visitorId !== incomingVisitorId)) {
    setVisitorCookie(response, request.visitorId);
  }
  if ((request.method === "GET" || request.method === "HEAD") && requestPath === "/test") {
    const search = new URL(request.url, "http://localhost").search;
    response.writeHead(301, { Location: `/test/${search}` });
    response.end();
    return;
  }
  if ((request.method === "GET" || request.method === "HEAD") &&
      ["/instructors.html", "/test/instructors.html"].includes(requestPath)) {
    const search = new URL(request.url, "http://localhost").search;
    const base = requestPath.startsWith("/test/") ? "/test" : "";
    response.writeHead(301, { Location: `${base}/instructors${search}` });
    response.end();
    return;
  }
  if ((request.method === "GET" || request.method === "HEAD") &&
      ["/index-v1.html", "/v2", "/v2/", "/v3", "/v3/", "/v3.html"].includes(requestPath)) {
    const search = new URL(request.url, "http://localhost").search;
    response.writeHead(301, { Location: `/${search}` });
    response.end();
    return;
  }
  if (request.method === "OPTIONS" && (requestPath.startsWith("/api/instructors") || requestPath.startsWith("/api/admin/instructors"))) {
    response.writeHead(204, response.corsHeaders);
    response.end();
    return;
  }
  if (instructorApiHandler && await instructorApiHandler(request, response, {
    prisma: instructorPrisma, sendJson, reportCriticalError,
    allowSubmission: allowInstructorSubmission, allowAdminFailure: allowInstructorAdminFailure, adminKey: process.env.INSTRUCTOR_ADMIN_KEY
  })) return;
  if (requestPath.startsWith("/api/instructors") || requestPath.startsWith("/api/admin/instructors")) {
    sendJson(response, 503, { error: "Сервіс інструкторів тимчасово недоступний." });
    return;
  }
  if (schoolApiHandler && await schoolApiHandler(request, response, {
    prisma: instructorPrisma, sendJson, reportCriticalError,
    allowAdminFailure: allowInstructorAdminFailure, adminKey: process.env.INSTRUCTOR_ADMIN_KEY
  })) return;
  if (requestPath.startsWith("/api/schools") || requestPath.startsWith("/api/admin/schools") || requestPath.startsWith("/api/memberships")) {
    sendJson(response, 503, { error: "Сервіс автошкіл тимчасово недоступний." });
    return;
  }
  if (handleSeoRequest(request, response, requestPath)) return;
  if (request.method === "OPTIONS" && (requestPath === "/api/questions/by-ids" || requestPath === "/api/report-question" || requestPath === "/api/feedback" || requestPath === "/api/analytics/event" || requestPath === "/api/visitor-thanks" || requestPath === "/api/targeted-feedback" || requestPath === "/api/targeted-feedback-dismiss" || requestPath === "/api/leaderboard/name" || requestPath === "/api/leaderboard/score" || requestPath === "/api/auth/challenge" || requestPath === "/api/auth/telegram" || requestPath === "/api/auth/logout" || requestPath === "/api/account/data" || requestPath === "/api/account/data/sync")) {
    response.writeHead(204, response.corsHeaders);
    response.end();
    return;
  }
  if (request.method === "GET" && requestPath === "/api/auth/session") {
    sendJson(response, 200, telegramSessionPayload(request));
    return;
  }
  if (request.method === "POST" && requestPath === "/api/auth/challenge") {
    getTelegramLoginChallenge(request, response);
    return;
  }
  if (request.method === "POST" && requestPath === "/api/auth/telegram") {
    await authenticateTelegram(request, response);
    return;
  }
  if (request.method === "POST" && requestPath === "/api/auth/logout") {
    try {
      await logoutTelegram(request, response);
    } catch (error) {
      reportCriticalError(error, "telegram-logout");
      sendJson(response, 500, { error: "Не вдалося завершити сесію" });
    }
    return;
  }
  if (request.method === "GET" && requestPath === "/api/account/data") {
    await handleAccountData(request, response, "read");
    return;
  }
  if (request.method === "POST" && requestPath === "/api/account/data/sync") {
    await handleAccountData(request, response, "merge");
    return;
  }
  if (request.method === "PUT" && requestPath === "/api/account/data") {
    await handleAccountData(request, response, "write");
    return;
  }
  if (request.method === "GET" && requestPath === "/api/questions/random") {
    handleRandomQuestions(request, response);
    return;
  }
  if (request.method === "POST" && requestPath === "/api/questions/by-ids") {
    handleQuestionsByIds(request, response);
    return;
  }
  if (request.method === "GET" && requestPath === "/api/questions/ticket") {
    handleTicketQuestions(request, response);
    return;
  }
  if (request.method === "GET" && requestPath === "/api/test-eligibility") {
    getTestEligibility(request, response);
    return;
  }
  if (request.method === "GET" && requestPath === "/api/targeted-feedback-prompt") {
    getTargetedFeedbackPrompt(request, response);
    return;
  }
  if (request.method === "GET" && requestPath === "/api/leaderboard") {
    const dailyCheckIn = new URL(request.url, "http://localhost").searchParams.get("dailyCheckIn") === "1";
    void getLeaderboard(request, response, dailyCheckIn);
    return;
  }
  if (request.method === "GET" && requestPath === "/api/analytics") {
    if (!analyticsKey || request.headers["x-analytics-key"] !== analyticsKey) {
      sendJson(response, 401, { error: "Unauthorized" });
      return;
    }
    void publicAnalytics().then((data) => {
      sendJson(response, 200, data);
    }).catch((error) => {
      void reportCriticalError(error, "analytics-read");
      sendJson(response, 500, { error: "Не вдалося завантажити аналітику." });
    });
    return;
  }
  if (request.method === "POST" && requestPath === "/api/telegram/webhook") {
    handleTelegramWebhook(request, response);
  } else if (request.method === "POST" && requestPath === "/api/report-question") {
    if (allowReport(request, response)) reportQuestion(request, response);
  } else if (request.method === "POST" && requestPath === "/api/feedback") {
    if (allowReport(request, response)) submitFeedback(request, response);
  } else if (request.method === "POST" && requestPath === "/api/targeted-feedback") {
    if (allowTargetedSurveyRequest(request, response)) submitTargetedFeedback(request, response);
  } else if (request.method === "POST" && requestPath === "/api/targeted-feedback-dismiss") {
    if (allowTargetedSurveyRequest(request, response)) dismissTargetedFeedback(request, response);
  } else if (request.method === "POST" && requestPath === "/api/leaderboard/name") {
    if (allowAnalyticsEvent(request, response)) saveLeaderboardName(request, response);
  } else if (request.method === "POST" && requestPath === "/api/leaderboard/score") {
    if (allowAnalyticsEvent(request, response)) recordLeaderboardScore(request, response);
  } else if (request.method === "POST" && requestPath === "/api/client-error") {
    reportClientError(request, response);
  } else if (request.method === "POST" && requestPath === "/api/visitor-thanks") {
    reportVisitorThanksReaction(request, response);
  } else if (request.method === "POST" && requestPath === "/api/analytics/event") {
    if (allowAnalyticsEvent(request, response)) trackAnalyticsEvent(request, response);
  } else if (request.method === "GET" || (request.method === "HEAD" && !requestPath.startsWith("/api/"))) {
    serveStatic(request, response);
  } else {
    sendJson(response, 405, { error: "Method not allowed" });
  }
});

server.on("clientError", (error, socket) => {
  const clientAddress = socket.remoteAddress || "unknown";
  const clientError = `${error.code || "HTTP_CLIENT_ERROR"}: ${error.message} (remote: ${clientAddress})`;
  console.warn("HTTP client error:", clientError);
  const isBenignClientDisconnect = ["ECONNRESET", "EPIPE", "HPE_INVALID_METHOD", "HPE_INVALID_URL", "HPE_HEADER_OVERFLOW"].includes(error.code);
  if (!isBenignClientDisconnect) {
    reportCriticalError(new Error(clientError), "http-client");
  }
  if (!socket.destroyed) socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", errorDetails(error));
  reportCriticalError(error, "uncaught-exception");
});

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", errorDetails(error));
  reportCriticalError(error, "unhandled-rejection");
});

async function startServer() {
  if (process.env.DATABASE_URL) {
    const { pool } = await import("./db/database.mjs");
    databasePool = pool;
    try {
      await databasePool.query("SELECT 1");
      const [{ PrismaClient }, { handleInstructors }, { handleSchools }] = await Promise.all([
        import("@prisma/client"),
        import("./instructors-api.mjs"),
        import("./schools-api.mjs")
      ]);
      instructorPrisma = new PrismaClient();
      instructorApiHandler = handleInstructors;
      schoolApiHandler = handleSchools;
      console.log("PostgreSQL: connected");
    } catch (error) {
      console.error("PostgreSQL connection failed:", error);
      await databasePool.end();
      databasePool = null;
      process.exitCode = 1;
      return;
    }
  }

  server.listen(port, process.env.HOST || undefined, () => {
    console.log(`Roadwise server: http://localhost:${port}; analytics: ${analyticsPath}`);
    configureTelegramWebhook();
  });
}

startServer().catch((error) => {
  console.error("Roadwise server startup failed:", error);
  process.exitCode = 1;
});
