import { AVAILABLE_TOPICS, INSTRUCTOR_MODE_CONFIG, RANDOM_TEST_CATEGORIES } from "./available-topics.js";
import { migrateLegacyTopicTest, readTopicTests, removeTopicTest, saveCompletedTopicTest, saveTopicTest } from "./topic-test-storage.js";
import { initExpressTest } from "./express-test.js";
import { initLeaderboardInvite } from "./leaderboard-invite.js";
import { initializeAccountDataSync } from "./account-data-sync.js";
import { removeUserStorageItem, setUserStorageItem } from "./user-storage.js";

await initializeAccountDataSync();
migrateLegacyTopicTest();
const state = { questions: [], topicCatalog: [], topicIds: {}, topicCache: new Map(), ticketCache: new Map(), ticketProgress: JSON.parse(localStorage.getItem("roadwise-ticket-progress") || "{}"), ticketCategory: null, ticketNumber: null, selectedCategory: null, instructorMode: localStorage.getItem("roadwise-instructor-mode") === "1", activeInstructorTest: false, currentTest: [], currentIndex: 0, selectedAnswer: null, mode: "random", topic: null, lastResult: null, examFailed: false, errors: JSON.parse(localStorage.getItem("roadwise-errors") || "[]"), history: JSON.parse(localStorage.getItem("roadwise-history") || "[]"), topicProgress: JSON.parse(localStorage.getItem("roadwise-topic-progress") || "{}"), timerInterval: null, timerStartedAt: null, savedQuestions: JSON.parse(localStorage.getItem("roadwise-saved") || "[]"), answerMode: (localStorage.getItem("roadwise-answer-mode") || "instant") };
const isReturningVisitor = localStorage.getItem("roadwise-visited") === "1";
setUserStorageItem("roadwise-visited", "1");
let pendingRating = null;
let pendingTestStart = null;
let pendingLeaveView = null;
let resumeToastTest = null;
let leaderboardProfileName = "";
let leaderboardProfilePoints = 0;
let leaderboardInvite = null;
const $ = (selector) => document.querySelector(selector);
const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);
const dataRequestVersion = Date.now().toString(36);
let lastClientErrorAt = 0;
let pendingCategoryStart = null;
let appStatusTimeout = null;
const CATEGORY_TOPIC_IDS = new Set(Object.values(RANDOM_TEST_CATEGORIES).flatMap(({ topicIds }) => topicIds));

function showAppError(message, retry = null, { testAttemptLimit = false } = {}) {
  if (appStatusTimeout !== null) window.clearTimeout(appStatusTimeout);
  const status = $("#app-status");
  $("#app-status-message").textContent = message;
  $("#app-status-retry").classList.toggle("hidden", !retry);
  $("#app-status-close").classList.toggle("hidden", !testAttemptLimit);
  status.classList.remove("hidden");
  status.classList.toggle("is-test-limit-toast", testAttemptLimit);
  status.dataset.retry = retry ? "available" : "none";
  state.retryAction = retry;
  appStatusTimeout = testAttemptLimit ? window.setTimeout(clearAppError, 5000) : null;
}

function clearAppError() {
  const status = $("#app-status");
  if (appStatusTimeout !== null) window.clearTimeout(appStatusTimeout);
  appStatusTimeout = null;
  status.classList.add("hidden");
  status.classList.remove("is-test-limit-toast");
  $("#app-status-close").classList.add("hidden");
  state.retryAction = null;
}

function reportClientError(error) {
  if (Date.now() - lastClientErrorAt < 30_000) return;
  lastClientErrorAt = Date.now();
  const payload = { message: error?.message || String(error), stack: error?.stack || "", url: window.location.href };
  fetch("api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true }).catch(() => { });
}

function loadQuestionImage(elements, question) {
  elements.questionImageFallback.classList.add("hidden");
  elements.questionImageRetryButton.classList.remove("hidden");
  elements.questionImageFallbackText.textContent = "Не вдалося завантажити зображення.";
  elements.questionImage.classList.remove("hidden");
  elements.questionImage.onload = () => elements.questionImageFallback.classList.add("hidden");
  elements.questionImage.onerror = () => {
    elements.questionImage.classList.add("hidden");
    elements.questionImageFallback.classList.remove("hidden");
  };
  elements.questionImageRetryButton.onclick = () => retryQuestionImage(elements, question);
  elements.questionImage.src = question.image;
  elements.questionImage.alt = `Ілюстрація до питання ${question.id}`;
}

function retryQuestionImage(elements, question) {
  elements.questionImageRetryButton.classList.add("hidden");
  elements.questionImage.onload = () => elements.questionImageFallback.classList.add("hidden");
  elements.questionImage.onerror = () => {
    elements.questionImageFallbackText.textContent = "Перепрошуємо, зображення тимчасово недоступне.";
    reportImageLoadError(question);
  };
  const separator = question.image.includes("?") ? "&" : "?";
  elements.questionImage.src = `${question.image}${separator}retry=${Date.now()}`;
}

function reportImageLoadError(question) {
  if (Date.now() - lastClientErrorAt < 30_000) return;
  lastClientErrorAt = Date.now();
  const payload = { message: `Зображення не завантажилось після повторної спроби: ${question.image} (питання ${question.id})`, stack: "", url: window.location.href };
  fetch("api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true }).catch(() => { });
}
function trackAnalyticsEvent(event, details = {}) {
  fetch("api/analytics/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, ...details }),
    keepalive: true
  }).then((response) => {
    if (!response.ok) throw new Error(`Не вдалося зберегти аналітичну подію ${event}: ${response.status}`);
  }).catch(reportClientError);
}

trackAnalyticsEvent("page_view", { mode: "none", topic: "all", total: 0 });

async function loadQuestions() {
  clearAppError();
  const indexResponse = await fetch(`questions.by-topic/index.json?v=${dataRequestVersion}`, { cache: "no-store" });
  if (!indexResponse.ok) throw new Error(`Не вдалося завантажити індекс тем: ${indexResponse.status}`);

  state.topicCatalog = await indexResponse.json();
  state.topicIds = Object.fromEntries(state.topicCatalog.map((topic) => [topic.topic, topic.file.replace(/\.json$/, "")]));
  updateNavBadge();
  renderHome();
  if ($("#tickets-view").classList.contains("is-visible")) void renderTickets();
}

function topics() { return state.topicCatalog.map((topic) => topic.topic); }
function topicId(topic) { return state.topicIds[topic]; }
function isTopicAvailable(topic) { return AVAILABLE_TOPICS.length === 0 || AVAILABLE_TOPICS.includes(topicId(topic)); }
function availableTopicCatalog() { return state.topicCatalog.filter((topic) => isTopicAvailable(topic.topic)); }
function topicEntry(topic) { return state.topicCatalog.find((item) => item.topic === topic); }

async function loadTopicQuestions(topicEntry) {
  if (state.topicCache.has(topicEntry.file)) return state.topicCache.get(topicEntry.file);
  const response = await fetch(`questions.by-topic/${encodeURIComponent(topicEntry.file)}?v=${dataRequestVersion}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Не вдалося завантажити файл теми: ${response.status}`);
  const questions = await response.json();
  state.topicCache.set(topicEntry.file, questions);
  return questions;
}

async function loadQuestionsForTopics(topicEntries) {
  const questionGroups = await Promise.all(topicEntries.map((entry) => loadTopicQuestions(entry)));
  return questionGroups.flat();
}

async function loadQuestionsByIds(ids) {
  const uniqueIds = [...new Set(ids)];
  const batches = [];
  for (let index = 0; index < uniqueIds.length; index += 1000) {
    batches.push(uniqueIds.slice(index, index + 1000));
  }
  const questionGroups = await Promise.all(batches.map(async (batch) => {
    const response = await fetch("api/questions/by-ids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: batch }),
      cache: "no-store"
    });
    if (!response.ok) throw new Error(`Не вдалося завантажити питання для повторення: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.questions)) throw new Error("Сервер повернув некоректний список питань");
    return data.questions;
  }));
  return questionGroups.flat();
}

async function loadRandomQuestions(count, category) {
  const categoryParam = category ? `&category=${encodeURIComponent(category)}` : "";
  const response = await fetch(`api/questions/random?count=${count}${categoryParam}&v=${dataRequestVersion}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Не вдалося завантажити питання: ${response.status}`);
  const data = await response.json();
  return Array.isArray(data.questions) ? data.questions : [];
}

function getTicketTopics(category) {
  const categoryTopicIds = RANDOM_TEST_CATEGORIES[category].topicIds;
  return availableTopicCatalog().filter((topic) => {
    const id = topic.file.replace(/\.json$/, "");
    return !CATEGORY_TOPIC_IDS.has(id) || categoryTopicIds.includes(id);
  });
}

function generateTickets(groups, ticketSize = 20, fillPartialTickets = false) {
  const questionsByTopic = new Map();
  const allQuestions = groups.flat();
  allQuestions.forEach((question) => {
    const group = questionsByTopic.get(question.topic) || [];
    group.push(question);
    questionsByTopic.set(question.topic, group);
  });
  const questionCount = allQuestions.length;
  const ticketCount = Math.ceil(questionCount / ticketSize);
  if (!ticketCount) return [];
  const tickets = Array.from({ length: ticketCount }, () => []);
  let ticketIndex = 0;
  questionsByTopic.forEach((topicQuestions) => topicQuestions.forEach((question) => {
    tickets[ticketIndex].push(question);
    ticketIndex = (ticketIndex + 1) % ticketCount;
  }));
  if (fillPartialTickets && allQuestions.length >= ticketSize) {
    tickets.forEach((ticket, index) => {
      const includedIds = new Set(ticket.map((question) => question.id));
      const startIndex = (index * ticketSize) % questionCount;
      for (let offset = 0; ticket.length < ticketSize && offset < questionCount; offset += 1) {
        const question = allQuestions[(startIndex + offset) % questionCount];
        if (!includedIds.has(question.id)) {
          ticket.push(question);
          includedIds.add(question.id);
        }
      }
    });
  }
  return tickets;
}

async function loadTicket(category, ticketNumber) {
  const response = await fetch(
    `api/questions/ticket?category=${encodeURIComponent(category)}&number=${encodeURIComponent(ticketNumber)}&v=${dataRequestVersion}`,
    { cache: "no-store" },
  );
  if (!response.ok) throw new Error(`Не вдалося завантажити білет: ${response.status}`);
  const data = await response.json();
  return Array.isArray(data.questions) ? data.questions : [];
}

async function renderTickets(category = state.ticketCategory) {
  const heading = $("#tickets-view h1");
  const description = $("#tickets-description");
  const summaryCount = $("#tickets-count");
  const summaryLabel = $("#tickets-summary-label");
  const status = $("#tickets-status");
  const list = $("#ticket-list");
  const backButton = $("#tickets-category-back");
  if (!category && state.instructorMode) category = "instructor";
  if (!category || (category !== "instructor" && !Object.hasOwn(RANDOM_TEST_CATEGORIES, category))) {
    state.ticketCategory = null;
    heading.textContent = "Тести за білетами.";
    description.textContent = "Обери категорію посвідчення, щоб переглянути відповідні білети.";
    summaryCount.textContent = String(Object.keys(RANDOM_TEST_CATEGORIES).length + 1);
    summaryLabel.textContent = "наборів";
    status.textContent = "Спочатку обери категорію або режим інструктора.";
    backButton.classList.add("hidden");
    list.innerHTML = `${Object.entries(RANDOM_TEST_CATEGORIES).map(([key, option]) => `
      <button class="ticket-card ticket-category-card" type="button" data-ticket-category="${key}">
        <span class="ticket-number">КАТЕГОРІЯ</span>
        <span class="ticket-title">${option.label}</span>
        <span class="ticket-meta">Переглянути білети</span>
        <span class="ticket-arrow" aria-hidden="true">↗</span>
      </button>
    `).join("")}
      <button class="ticket-card ticket-category-card" type="button" data-ticket-category="instructor">
        <span class="ticket-number">УСІ ТЕМИ</span>
        <span class="ticket-title">Інструктор</span>
        <span class="ticket-meta">Білети по 60 питань</span>
        <span class="ticket-arrow" aria-hidden="true">↗</span>
      </button>`;
    return;
  }

  state.ticketCategory = category;
  const isInstructorTickets = category === "instructor";
  const categoryLabel = isInstructorTickets ? "усі теми" : RANDOM_TEST_CATEGORIES[category].label;
  heading.textContent = isInstructorTickets ? "Білети · режим інструктора" : `Білети · ${categoryLabel}`;
  description.textContent = isInstructorTickets ? "Білети по 60 питань, рівномірно розподілених між усіма темами." : "Обери білет і пройди його повністю.";
  const selectedTopics = isInstructorTickets ? availableTopicCatalog() : getTicketTopics(category);
  const totalQuestions = selectedTopics.reduce((total, topic) => total + topic.count, 0);
  const ticketSize = isInstructorTickets ? INSTRUCTOR_MODE_CONFIG.ticketSize : 20;
  const ticketCount = ticketSize ? Math.ceil(totalQuestions / ticketSize) : 0;
  summaryCount.textContent = String(ticketCount);
  summaryLabel.textContent = "білетів";
  status.textContent = `${totalQuestions.toLocaleString("uk-UA")} питань. Завантаження відбудеться після вибору білета.`;
  backButton.classList.toggle("hidden", isInstructorTickets && state.instructorMode);
  list.innerHTML = Array.from({ length: ticketCount }, (_, index) => {
    const number = index + 1;
    const progress = state.ticketProgress[category]?.[number];
    const progressClass = progress?.passed ? "is-passed" : progress ? "is-attempted" : "";
    const progressLabel = progress ? `<span class="ticket-status">${progress.passed ? "✓ Складено" : "Не складено"} · ${progress.mistakes} помилок</span>` : "";
    return `
      <button class="ticket-card ${progressClass}" type="button" data-ticket-number="${number}">
        <span class="ticket-number">${String(number).padStart(2, "0")}</span>
        <span class="ticket-title">Білет ${number}</span>
        <span class="ticket-meta">${isInstructorTickets ? "60 питань" : "до 20 питань"} · завантажити</span>
        ${progressLabel}
        <span class="ticket-arrow" aria-hidden="true">↗</span>
      </button>
    `;
  }).join("");
}
function saveProgress() {
  setUserStorageItem("roadwise-errors", JSON.stringify(state.errors));
  setUserStorageItem("roadwise-history", JSON.stringify(state.history));
  setUserStorageItem("roadwise-topic-progress", JSON.stringify(state.topicProgress));
  setUserStorageItem("roadwise-saved", JSON.stringify(state.savedQuestions));
}

function saveCurrentTestProgress() {
  if (!["topic", "ticket", "random"].includes(state.mode) || !state.currentTest.length) return;
  const hasAnsweredQuestion = state.currentTest.some((question) => question.userAnswer !== undefined);
  if (!hasAnsweredQuestion && state.mode !== "topic" && !state.activeInstructorTest) {
    clearCurrentTestProgress();
    return;
  }
  const saved = {
    mode: state.mode,
    topic: state.topic,
    category: state.selectedCategory,
    ticket: state.ticketNumber,
    instructorMode: state.activeInstructorTest,
    startedAt: state.timerStartedAt,
    currentIndex: state.currentIndex,
    questions: state.currentTest
  };
  if (state.mode === "topic") saveTopicTest(saved);
  setUserStorageItem("roadwise-test-progress", JSON.stringify(saved));
}

function clearCurrentTestProgress() {
  removeUserStorageItem("roadwise-test-progress");
}

function loadCurrentTestProgress(savedTest = null) {
  try {
    const saved = savedTest || JSON.parse(localStorage.getItem("roadwise-test-progress") || "null");
    if (
      !saved ||
      !["topic", "ticket", "random"].includes(saved.mode) ||
      (saved.mode === "topic" && typeof saved.topic !== "string") ||
      (saved.mode === "ticket" && (!(saved.category === "instructor" || Object.hasOwn(RANDOM_TEST_CATEGORIES, saved.category)) || !Number.isInteger(saved.ticket))) ||
      !Array.isArray(saved.questions) ||
      !saved.questions.length
    ) {
      clearCurrentTestProgress();
      return false;
    }
    state.currentTest = saved.questions;
    state.mode = saved.mode;
    state.topic = saved.topic || null;
    state.selectedCategory = saved.category || null;
    state.activeInstructorTest = saved.instructorMode === true || saved.category === "instructor";
    state.ticketCategory = saved.mode === "ticket" ? saved.category : state.ticketCategory;
    state.ticketNumber = saved.mode === "ticket" ? saved.ticket : null;
    state.timerStartedAt = Number.isFinite(saved.startedAt) ? saved.startedAt : null;
    state.currentIndex = Math.min(Math.max(Number(saved.currentIndex) || 0, 0), state.currentTest.length - 1);
    return true;
  } catch {
    clearCurrentTestProgress();
    return false;
  }
}

function testModeLabel(mode, topic, category = null, ticketNumber = null) {
  if (mode === "mistakes") return "Мої помилки";
  if (mode === "saved") return "Збережені питання";
  if (mode === "ticket") return `Білет ${ticketNumber} · ${category === "instructor" ? "іспит інструктора" : RANDOM_TEST_CATEGORIES[category]?.label || "категорія"}`;
  if (topic) return topic;
  if (mode === "random" && state.activeInstructorTest) return "Іспит інструктора";
  return mode === "random" && category ? `Випадковий тест · ${RANDOM_TEST_CATEGORIES[category].label}` : "Випадковий тест";
}
function updateBackButtonLabel(label) {
  $(".back-button span").textContent = label;
}

function updateRestartTestInfo() {
  $("#restart-test-info").textContent = `${testModeLabel(state.mode, state.topic, state.selectedCategory, state.ticketNumber)} · питання ${state.currentIndex + 1}/${state.currentTest.length}`;
}

function showResumeToast() {
  const hasCurrentTest = loadCurrentTestProgress();
  const lastTopicTest = readTopicTests().at(-1);
  if (lastTopicTest && (!hasCurrentTest || state.mode === "topic")) {
    loadCurrentTestProgress(lastTopicTest);
  } else if (!hasCurrentTest) {
    resumeToastTest = null;
    $("#resume-toast").classList.add("hidden");
    return;
  }
  resumeToastTest = {
    mode: state.mode, topic: state.topic, category: state.selectedCategory, ticket: state.ticketNumber,
    instructorMode: state.activeInstructorTest, startedAt: state.timerStartedAt,
    currentIndex: state.currentIndex, questions: state.currentTest,
  };
  $("#resume-toast-details").textContent = `${testModeLabel(state.mode, state.topic, state.selectedCategory, state.ticketNumber)} · питання ${state.currentIndex + 1} з ${state.currentTest.length}`;
  $("#resume-toast").classList.remove("hidden");
}

function resumeSavedTest(savedTest = null) {
  if (savedTest && !loadCurrentTestProgress(savedTest)) return;
  if (state.mode === "topic") saveCurrentTestProgress();
  $("#resume-toast").classList.add("hidden");
  $("#restart-modal").classList.add("hidden");
  pendingTestStart = null;
  if (!state.currentTest.length) return;
  state.examFailed = false;
  $("#test-empty-state").classList.add("hidden");
  $("#test-result").classList.add("hidden");
  $("#test-mode-label").textContent = testModeLabel(state.mode, state.topic, state.selectedCategory, state.ticketNumber);
  updateBackButtonLabel(state.mode === "ticket" ? "До білетів" : state.mode === "topic" ? "До тем" : "До меню");
  $(".question-nav").classList.remove("hidden");
  $(".progress-track").classList.remove("hidden");
  $(".test-progress-label").classList.remove("hidden");
  $("#topic-picker").classList.add("hidden");
  $("#question-layout").classList.remove("hidden");
  showView("test");
  renderQuestion();
  if (state.mode === "random" || state.mode === "ticket") startExamTimer(state.timerStartedAt ?? Date.now());
}

function requestTestStart(mode, topic = null, options = {}) {
  const savedTopic = mode === "topic" && topic ? readTopicTests().find((test) => test.topic === topic) : null;
  const hasCurrentTest = Boolean(localStorage.getItem("roadwise-test-progress")) && loadCurrentTestProgress();
  if (hasCurrentTest && state.mode === "topic" && state.topic === topic && mode === "topic") {
    resumeSavedTest(savedTopic || undefined);
    return;
  }
  if (hasCurrentTest && state.mode !== "topic") {
    if (!state.currentTest.length) loadCurrentTestProgress();
    showView("test");
    pendingTestStart = { mode, topic, options };
    updateRestartTestInfo();
    $("#restart-modal").classList.remove("hidden");
    return;
  }
  if (savedTopic) {
    resumeSavedTest(savedTopic);
    return;
  }
  startTest(mode, topic, { ...options, skipPrompt: true });
}

function closeRestartModal() {
  pendingTestStart = null;
  $("#restart-modal").classList.add("hidden");
}

function startPendingTest(restart) {
  const nextTest = pendingTestStart;
  if (!nextTest) return;
  closeRestartModal();
  clearCurrentTestProgress();
  startTest(nextTest.mode, nextTest.topic, { ...nextTest.options, skipPrompt: true, restart });
}

function isQuestionSaved(id) { return state.savedQuestions.some((item) => item.id === id); }

function toggleSavedQuestion(question) {
  const index = state.savedQuestions.findIndex((item) => item.id === question.id);
  if (index >= 0) state.savedQuestions.splice(index, 1);
  else state.savedQuestions.push({ id: question.id, topic: question.topic, question: question.question, answers: question.answers, correctAnswer: question.correctAnswer, image: question.image ?? null, savedAt: new Date().toISOString() });
  saveProgress();
  updateNavBadge();
}

function removeSavedQuestion(id) {
  state.savedQuestions = state.savedQuestions.filter((item) => item.id !== id);
  saveProgress();
  renderSavedView();
  updateNavBadge();
}

function clearSavedQuestions() {
  state.savedQuestions = [];
  saveProgress();
  renderSavedView();
  updateNavBadge();
}

function openSavedClearModal() {
  if (!state.savedQuestions.length) return;
  $("#saved-clear-modal").classList.remove("hidden");
  $("#saved-clear-cancel").focus();
}

function closeSavedClearModal(restoreFocus = true) {
  $("#saved-clear-modal").classList.add("hidden");
  if (restoreFocus) $("#saved-clear-all").focus();
}

function updateNavBadge() {
  const badge = $("#saved-nav-count");
  badge.textContent = state.savedQuestions.length;
  badge.classList.toggle("hidden", !state.savedQuestions.length);
  const errorsBadge = $("#errors-nav-count");
  errorsBadge.textContent = state.errors.length;
  errorsBadge.classList.toggle("hidden", !state.errors.length);
}

function renderSavedView() {
  const list = $("#saved-list");
  const hasSaved = state.savedQuestions.length > 0;
  $("#saved-empty-state").classList.toggle("hidden", hasSaved);
  $("#saved-actions").classList.toggle("hidden", !hasSaved);
  $("#saved-count").textContent = `${state.savedQuestions.length} питань`;
  list.innerHTML = hasSaved ? state.savedQuestions.map((question) => `<div class="saved-item" data-question-id="${question.id}"><button type="button" class="saved-item-header"><div class="saved-item-labels"><span class="saved-item-topic">${question.topic}</span><span class="saved-item-question">${question.question}</span></div><span class="saved-item-toggle"><svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 1024 1024"><title>arrow-down-bold</title><path fill="currentColor" d="M104.7 338.8a64 64 0 0 1 90.5 0L512 655.6l316.8-316.8a64 64 0 0 1 90.5 90.4l-362 362.1a64 64 0 0 1-90.5 0l-362.1-362a64 64 0 0 1 0-90.5"/></svg></span></button><div class="saved-item-body hidden">${question.image ? `<img class="saved-item-image" src="${question.image}" alt="Ілюстрація до питання ${question.id}" loading="lazy" />` : ""}<ul class="saved-item-answers">${question.answers.map((answer, index) => `<li class="${index === question.correctAnswer ? "is-correct" : ""}">${answer}</li>`).join("")}</ul><button type="button" class="saved-item-remove" data-remove-id="${question.id}">Видалити</button></div></div>`).join("") : "";
  list.querySelectorAll(".saved-item-header").forEach((header) => header.addEventListener("click", () => {
    const item = header.closest(".saved-item");
    item.classList.toggle("is-open");
    item.querySelector(".saved-item-body").classList.toggle("hidden");
  }));
  list.querySelectorAll("[data-remove-id]").forEach((button) => button.addEventListener("click", (event) => { event.stopPropagation(); removeSavedQuestion(button.dataset.removeId); }));
}

async function renderErrorsView() {
  const list = $("#errors-list");
  const hasErrors = state.errors.length > 0;
  $("#errors-count").textContent = `${state.errors.length} питань`;
  $("#errors-empty-state").classList.toggle("hidden", hasErrors);
  $("#errors-actions").classList.toggle("hidden", !hasErrors);
  if (!hasErrors) { list.innerHTML = ""; return; }
  const errorQuestions = await loadQuestionsByIds(state.errors);
  list.innerHTML = errorQuestions.map((question) => `<div class="error-item"><div class="error-item-topic">${question.topic} · ${question.id}</div><strong>${question.question}</strong>${question.image ? `<img src="${question.image}" alt="Ілюстрація до питання ${question.id}" loading="lazy" />` : ""}<ul>${question.answers.map((answer, index) => `<li class="${index === question.correctAnswer ? "is-correct" : ""}">${answer}</li>`).join("")}</ul></div>`).join("");
}

function markTopicStarted(topic) {
  const id = topicId(topic);
  if (!id) return;
  state.topicProgress[id] = { status: "started" };
  saveProgress();
}

function markTopicCompleted(topic, mistakes, percent) {
  const id = topicId(topic);
  if (!id) return;
  const completedAt = new Date().toISOString();
  state.topicProgress[id] = { status: "completed", mistakes, percent, completedAt };
  saveProgress();
}

function calculateStreak() {
  if (!state.history.length) return 0;
  const activeDays = new Set(state.history.map((item) => item.date.slice(0, 10)));
  const cursor = new Date();
  if (!activeDays.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (activeDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function renderHome() {
  $("#tests-count").textContent = state.history.length;
  const average = state.history.length ? Math.round(state.history.reduce((sum, item) => sum + item.percent, 0) / state.history.length) : null;
  $("#average-score").textContent = average === null ? "—" : `${average}%`;
  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const weekStart = new Date(today);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const weekStartKey = weekStart.toISOString().slice(0, 10);
  const renderAverage = (entries) => entries.length
    ? `${Math.round(entries.reduce((sum, item) => sum + item.percent, 0) / entries.length)}%`
    : "—";
  $("#average-score-week").textContent = renderAverage(state.history.filter((item) => item.date.slice(0, 10) >= weekStartKey));
  $("#average-score-today").textContent = renderAverage(state.history.filter((item) => item.date.slice(0, 10) === todayKey));
  $("#mistakes-description").textContent = state.errors.length ? `${state.errors.length} питань для повторення` : "Поки що помилок немає";
  $("#random-test-description").textContent = state.instructorMode ? "60 питань за 60 хвилин з усіх тем" : "20 питань для обраної категорії";
  const streakCount = $("#streak-count");
  if (streakCount) streakCount.textContent = calculateStreak();
}

function createScoreDisplay(points) {
  const score = document.createElement("span");
  score.className = "points-score-value";
  const gingerbread = document.createElement("img");
  gingerbread.src = "/images/design/gingerbread.png";
  gingerbread.alt = "";
  gingerbread.setAttribute("aria-hidden", "true");
  score.append(gingerbread, document.createTextNode(String(points)));
  return score;
}

function createTelegramBadge() {
  const badge = document.createElement("span");
  badge.className = "leaderboard-telegram-badge";
  badge.setAttribute("role", "img");
  badge.setAttribute("aria-label", "Авторизований через Telegram");
  badge.title = "Авторизований через Telegram";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24");
  const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  circle.setAttribute("cx", "12");
  circle.setAttribute("cy", "12");
  circle.setAttribute("r", "12");
  circle.setAttribute("fill", "currentColor");
  const plane = document.createElementNS("http://www.w3.org/2000/svg", "path");
  plane.setAttribute("fill", "#fff");
  plane.setAttribute("d", "m18.7 5.3-2.6 13c-.2.9-.7 1.1-1.4.7l-4-3-1.9 1.8c-.2.2-.4.4-.8.4l.3-4.1 7.5-6.8c.3-.3-.1-.4-.5-.2l-9.2 5.8-4-1.3c-.9-.3-.9-.9.2-1.3l15.6-6c.7-.3 1.3.2 1.1 1Z");
  svg.append(circle, plane);
  badge.append(svg);
  return badge;
}

function renderLeaderboardRows(leaders, profile) {
  const body = $("#leaderboard-body");
  const rows = Array.from({ length: 10 }, (_, index) => {
    const leader = leaders[index];
    const row = document.createElement("tr");
    if (index < 3 && leader) row.className = `leaderboard-row--${["first", "second", "third"][index]}`;
    const rank = document.createElement("td");
    rank.textContent = leader ? String(index + 1) : "—";
    const name = document.createElement("td");
    if (leader && index === 0 && leader.name) {
      const [firstLetter, ...remainingName] = Array.from(leader.name);
      const initial = document.createElement("span");
      initial.className = "leaderboard-name-initial";
      initial.textContent = firstLetter;
      name.append(initial, document.createTextNode(remainingName.join("")));
    } else {
      name.textContent = leader ? leader.name : index === 0 && !leaders.length ? "Поки що немає учасників" : "";
    }
    if (leader?.telegramAuthenticated) name.append(createTelegramBadge());
    const points = document.createElement("td");
    if (leader) points.append(createScoreDisplay(leader.points));
    row.append(rank, name, points);
    return row;
  });
  const isOutsideTopTen = Boolean(profile?.name) && profile.rank > 10;
  const ownStatus = $("#leaderboard-own-status");
  ownStatus.classList.toggle("hidden", !isOutsideTopTen);
  if (isOutsideTopTen) {
    const row = document.createElement("tr");
    row.className = "leaderboard-row--current";
    const rank = document.createElement("td");
    const name = document.createElement("td");
    name.textContent = profile.name;
    if (profile.telegramAuthenticated) name.append(createTelegramBadge());
    const points = document.createElement("td");
    points.append(createScoreDisplay(profile.points));
    row.append(rank, name, points);
    rows.push(row);
  }
  body.replaceChildren(...rows);
}

function renderLeaderboard(data) {
  leaderboardProfileName = data.profile.name || "";
  const points = Number.isSafeInteger(data.profile.points) ? data.profile.points : 0;
  leaderboardProfilePoints = points;
  const profileButton = $("#profile-name-button");
  profileButton.textContent = leaderboardProfileName || "Додати ім’я";
  profileButton.setAttribute("aria-label", leaderboardProfileName ? `Змінити ім’я: ${leaderboardProfileName}` : "Додати ім’я");
  $("#profile-points").textContent = String(points);
  $("#profile-points-label").textContent = pluralizeUk(points, "пряник", "пряники", "пряників");
  renderLeaderboardRows(data.leaders, data.profile);
  $("#leaderboard-status").classList.add("hidden");
  leaderboardInvite?.update(data.profile);
}

async function loadLeaderboard() {
  const response = await fetch("api/leaderboard", { cache: "no-store" });
  if (!response.ok) throw new Error(`Не вдалося завантажити рейтинг: ${response.status}`);
  const data = await response.json();
  if (!data.profile || !Array.isArray(data.leaders)) throw new Error("Сервер повернув некоректні дані рейтингу");
  renderLeaderboard(data);
  return data;
}

function openNameModal() {
  if (!$("#version-announcement-modal").classList.contains("hidden")) return;
  $("#name-form-status").textContent = "";
  $("#profile-name-input").value = leaderboardProfileName;
  $("#name-modal").classList.remove("hidden");
  $("#profile-name-input").focus();
}

function closeNameModal() {
  $("#name-modal").classList.add("hidden");
  setUserStorageItem("roadwise-name-prompt-dismissed", "1");
}

function closeLeaderboardWelcomeModal() {
  $("#leaderboard-welcome-modal").classList.add("hidden");
}

async function saveProfileName(event) {
  event.preventDefault();
  const submitButton = $("#name-save-button");
  const status = $("#name-form-status");
  if (submitButton.disabled) return;
  submitButton.disabled = true;
  status.textContent = "";
  try {
    const response = await fetch("api/leaderboard/name", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: $("#profile-name-input").value })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Не вдалося зберегти ім’я");
    renderLeaderboard(data);
    closeNameModal();
    if (data.welcomeBonus > 0) $("#leaderboard-welcome-modal").classList.remove("hidden");
  } catch (error) {
    status.textContent = error.message;
    reportClientError(error);
  } finally {
    submitButton.disabled = false;
  }
}

async function trackLeaderboardScore(result) {
  try {
    const response = await fetch("api/leaderboard/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result),
      keepalive: true
    });
    const data = await response.json();
    if (!response.ok) {
      const message = data.error || `Не вдалося зарахувати пряники: ${response.status}`;
      if (response.status === 429) {
        showAppError(message, null, { testAttemptLimit: true });
        return;
      }
      throw new Error(message);
    }
    let refreshed = true;
    try {
      await loadLeaderboard();
    } catch (error) {
      refreshed = false;
      reportClientError(error);
    }
    if (result.mode === "saved") return;
    $("#leaderboard-status").textContent = data.awardedPoints
      ? `За цей тест додано ${data.awardedPoints} ${pluralizeUk(data.awardedPoints, "пряник", "пряники", "пряників")}.${refreshed ? "" : " Рейтинг не оновився."}`
      : `За цей результат пряники не нараховано.${refreshed ? "" : " Рейтинг не оновився."}`;
    $("#leaderboard-status").classList.remove("hidden");
  } catch (error) {
    $("#leaderboard-status").textContent = "Не вдалося оновити рейтинг. Спробуй оновити сторінку.";
    $("#leaderboard-status").classList.remove("hidden");
    reportClientError(error);
  }
}

function showRatingPrompt() {
  if (!$("#version-announcement-modal").classList.contains("hidden")) return;
  if (!isReturningVisitor || state.history.length < 5 || localStorage.getItem("roadwise-rating")) return;
  window.setTimeout(() => {
    if ($("#name-modal").classList.contains("hidden") && $("#leaderboard-invite-modal").classList.contains("hidden")) $("#rating-modal").classList.remove("hidden");
  }, 650);
}

function closeRatingPrompt() { $("#rating-modal").classList.add("hidden"); }

function updateRatingStars(rating) {
  document.querySelectorAll(".rating-star").forEach((star) => {
    const starRating = Number(star.dataset.rating);
    star.classList.toggle("is-selected", starRating <= rating);
    star.setAttribute("aria-checked", starRating === rating ? "true" : "false");
  });
}

function setRating(rating) {
  pendingRating = rating;
  updateRatingStars(rating);
  $("#rating-confirm").disabled = false;
  $("#rating-hint").textContent = `Обрано: ${rating} з 5`;
  $("#rating-hint").classList.remove("is-success");
}

function confirmRating() {
  if (!pendingRating) return;
  setUserStorageItem("roadwise-rating", String(pendingRating));
  trackAnalyticsEvent("site_rating", { rating: pendingRating });
  $("#rating-hint").textContent = "Дякуємо за оцінку!";
  $("#rating-hint").classList.add("is-success");
  $("#rating-confirm").disabled = true;
  window.setTimeout(closeRatingPrompt, 700);
}

function closeMobileSidebar() {
  if (!window.matchMedia("(max-width: 800px)").matches) return;
  const appShell = $(".app-shell");
  if (!appShell.classList.contains("sidebar-expanded")) return;
  appShell.classList.remove("sidebar-expanded");
  $("#sidebar-toggle").setAttribute("aria-expanded", "false");
  $("#sidebar-toggle").setAttribute("aria-label", "Розгорнути навігацію");
}

function showView(viewName) {
  closeMobileSidebar();
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("is-visible", view.id === `${viewName}-view`));
  document.querySelectorAll("[data-view]").forEach((link) => link.classList.toggle("is-active", link.dataset.view === viewName));
  if (viewName !== "test") stopExamTimer();
  if (viewName === "home") {
    if (state.topicCatalog.length) renderHome();
    showResumeToast();
  } else {
    $("#resume-toast").classList.add("hidden");
  }
  if (viewName === "tickets") void renderTickets();
  if (viewName === "results") renderResultsView();
  if (viewName === "saved") renderSavedView();
  if (viewName === "errors") renderErrorsView().catch((error) => { reportClientError(error); showAppError("Не вдалося завантажити список помилок."); });
}

function requestLeaveTest(viewName) {
  if (
    viewName !== "test" &&
    $("#test-view").classList.contains("is-visible") &&
    !$("#question-layout").classList.contains("hidden") &&
    ["random", "ticket"].includes(state.mode) &&
    state.timerStartedAt !== null
  ) {
    pendingLeaveView = viewName;
    if (!state.currentTest.some((question) => question.userAnswer !== undefined)) {
      confirmLeaveTest();
      return false;
    }
    $("#leave-test-modal").classList.remove("hidden");
    $("#leave-test-cancel").focus();
    return true;
  }
  showView(viewName);
  return false;
}

function cancelLeaveTest() {
  pendingLeaveView = null;
  $("#leave-test-modal").classList.add("hidden");
}

function confirmLeaveTest() {
  if (!pendingLeaveView) return;
  const destination = pendingLeaveView;
  state.currentTest.forEach((question) => {
    if (question.userAnswer !== undefined && question.userAnswer !== question.correctAnswer && !state.errors.includes(question.id)) {
      state.errors.push(question.id);
    }
  });
  saveProgress();
  clearCurrentTestProgress();
  stopExamTimer();
  state.timerStartedAt = null;
  $("#test-timer-value").textContent = "00:00";
  state.currentTest = [];
  state.currentIndex = 0;
  state.lastResult = null;
  state.mode = "random";
  state.topic = null;
  state.ticketNumber = null;
  $("#test-mode-label").textContent = "Тест ще не розпочато";
  updateBackButtonLabel("До меню");
  $("#question-layout").classList.add("hidden");
  $("#question-nav").classList.add("hidden");
  $(".progress-track").classList.add("hidden");
  $(".test-progress-label").classList.add("hidden");
  $("#test-empty-state").classList.remove("hidden");
  $("#resume-toast").classList.add("hidden");
  updateNavBadge();
  cancelLeaveTest();
  showView(destination);
}

function formatTimerDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function startExamTimer(startedAt = Date.now()) {
  stopExamTimer();
  const timerButton = $("#test-timer");
  const timerValue = $("#test-timer-value");
  state.timerStartedAt = startedAt;
  timerButton.classList.remove("hidden");
  timerButton.classList.toggle("is-hidden", localStorage.getItem("roadwise-timer-hidden") === "1");
  const updateTimer = () => {
    const elapsed = Date.now() - state.timerStartedAt;
    if (state.activeInstructorTest) {
      const remaining = Math.max(0, INSTRUCTOR_MODE_CONFIG.durationMs - elapsed);
      timerValue.textContent = formatTimerDuration(remaining);
      if (remaining === 0) {
        stopExamTimer();
        finishTest();
      }
      return;
    }
    timerValue.textContent = formatTimerDuration(elapsed);
  };
  updateTimer();
  if (state.currentTest.length && $("#test-result").classList.contains("hidden")) {
    state.timerInterval = setInterval(updateTimer, 1000);
  }
}

function stopExamTimer() {
  if (state.timerInterval) { clearInterval(state.timerInterval); state.timerInterval = null; }
  $("#test-timer").classList.add("hidden");
}

function toggleExamTimerVisibility() {
  const timerButton = $("#test-timer");
  const nowHidden = !timerButton.classList.contains("is-hidden");
  timerButton.classList.toggle("is-hidden", nowHidden);
  setUserStorageItem("roadwise-timer-hidden", nowHidden ? "1" : "0");
}

async function startTest(mode = "random", topic = null, options = {}) {
  if (!options.skipPrompt && localStorage.getItem("roadwise-test-progress") && loadCurrentTestProgress()) {
    requestTestStart(mode, topic, options);
    return;
  }
  if (mode === "random" && !state.instructorMode && !Object.hasOwn(RANDOM_TEST_CATEGORIES, options.category)) {
    const savedCategory = localStorage.getItem("roadwise-random-category");
    if (savedCategory && Object.hasOwn(RANDOM_TEST_CATEGORIES, savedCategory)) {
      options = { ...options, category: savedCategory };
    } else {
      openRandomCategoryPicker({ mode, topic, options });
      return;
    }
  }
  if (mode === "topic" && !topic) {
    state.mode = mode; state.topic = null; state.currentIndex = 0; state.selectedAnswer = null; state.examFailed = false;
    state.selectedCategory = null; state.ticketNumber = null;
    $("#test-empty-state").classList.add("hidden");
    $("#test-mode-label").textContent = "Обери тему";
    $("#question-nav").classList.add("hidden");
    $(".progress-track").classList.add("hidden");
    $(".test-progress-label").classList.add("hidden");
    $("#topic-picker").classList.remove("hidden");
    $("#question-layout").classList.add("hidden");
    updateBackButtonLabel("До меню");
    renderTopicPicker();
    showView("test");
    return;
  }
  if (mode === "topic" && topic) {
    const savedTopic = readTopicTests().find((test) => test.topic === topic);
    if (savedTopic) {
      resumeSavedTest(savedTopic);
      return;
    }
  }
  if (mode === "topic" || mode === "ticket" || mode === "saved") {
    const params = new URLSearchParams({ mode });
    if (mode === "topic") params.set("topic", topic);
    else if (mode === "ticket") {
      params.set("category", options.category);
      params.set("ticket", String(options.ticket));
    } else params.set("total", String(state.savedQuestions.length));
    try {
      const response = await fetch(`api/test-eligibility?${params}`, { cache: "no-store" });
      const eligibility = await response.json();
      if (!response.ok) throw new Error(eligibility.error || `Не вдалося перевірити ліміт тесту (${response.status}).`);
      if (!eligibility || typeof eligibility.allowed !== "boolean" || typeof eligibility.message !== "string") {
        throw new Error("Сервер повернув некоректні дані про ліміт тесту.");
      }
      if (!eligibility.allowed) {
        showAppError(eligibility.message, null, { testAttemptLimit: true });
        return;
      }
    } catch (error) {
      reportClientError(error);
      showAppError(error instanceof Error ? error.message : "Не вдалося перевірити ліміт тесту.");
      return;
    }
  }
  clearCurrentTestProgress();
  state.mode = mode; state.topic = topic; state.currentIndex = 0; state.selectedAnswer = null; state.examFailed = false;
  state.activeInstructorTest = (mode === "random" && state.instructorMode) || (mode === "ticket" && options.category === "instructor");
  state.timerStartedAt = null;
  state.selectedCategory = ["random", "ticket"].includes(mode) ? options.category : null;
  state.ticketNumber = mode === "ticket" ? options.ticket : null;
  if (mode === "ticket") state.ticketCategory = options.category;
  $("#test-empty-state").classList.add("hidden");
  $("#test-result").classList.add("hidden");
  if (mode === "topic" && topic && !isTopicAvailable(topic)) return;
  let testSize;
  if (mode === "random") {
    try {
      state.currentTest = await loadRandomQuestions(
        state.activeInstructorTest ? INSTRUCTOR_MODE_CONFIG.questionCount : 20,
        state.activeInstructorTest ? undefined : options.category,
      );
    } catch (error) {
      reportClientError(error);
      showAppError("Не вдалося завантажити питання. Перевір з'єднання та спробуй ще раз.", () => startTest(mode, topic, { ...options, skipPrompt: true }));
      return;
    }
    testSize = state.currentTest.length;
  } else if (mode === "ticket") {
    try {
      state.currentTest = await loadTicket(options.category, options.ticket);
    } catch (error) {
      reportClientError(error);
      showAppError("Не вдалося завантажити білет. Перевір з'єднання та спробуй ще раз.", () => startTest(mode, topic, { ...options, skipPrompt: true }));
      return;
    }
    testSize = state.currentTest.length;
  } else if (mode === "saved") {
    state.currentTest = shuffle(state.savedQuestions.map((question) => ({ ...question })));
    testSize = state.currentTest.length;
  } else {
    const topicEntries = topic ? [topicEntry(topic)] : availableTopicCatalog();
    try {
      state.questions = await loadQuestionsForTopics(topicEntries.filter(Boolean));
    } catch (error) {
      reportClientError(error);
      showAppError("Не вдалося завантажити питання. Перевір з'єднання та спробуй ще раз.", () => startTest(mode, topic));
      return;
    }
    const pool = mode === "mistakes" ? state.questions.filter((question) => state.errors.includes(question.id)) : topic ? state.questions.filter((question) => question.topic === topic) : state.questions;
    testSize = mode === "topic" ? pool.length : Math.min(20, pool.length);
    state.currentTest = shuffle(pool).slice(0, testSize);
  }
  state.currentTest.forEach((question) => { delete question.userAnswer; delete question.showCorrectAnswer; });
  if (!state.currentTest.length) { showAppError("Тут поки немає питань для цього режиму."); return; }
  $("#test-mode-label").textContent = testModeLabel(mode, topic, state.selectedCategory, state.ticketNumber);
  updateBackButtonLabel(mode === "topic" && topic ? "До тем" : mode === "ticket" ? "До білетів" : "До меню");
  $(".question-nav").classList.remove("hidden");
  $(".progress-track").classList.remove("hidden");
  $(".test-progress-label").classList.remove("hidden");
  $("#topic-picker").classList.add("hidden");
  $("#question-layout").classList.remove("hidden");
  trackAnalyticsEvent("test_started", { mode, topic: topic || "all", category: state.selectedCategory, ticket: state.ticketNumber, total: testSize });
  if (mode === "random" || mode === "ticket") {
    startExamTimer();
    if (state.activeInstructorTest) saveCurrentTestProgress();
  }
  if (mode === "topic") saveCurrentTestProgress();
  showView("test"); renderQuestion();
}

function openRandomCategoryPicker(pendingStart) {
  pendingCategoryStart = pendingStart;
  $("#random-category-select").value = "";
  $("#random-category-remember").checked = false;
  $("#random-category-start").disabled = true;
  $("#random-category-modal").classList.remove("hidden");
}

function closeRandomCategoryPicker() {
  pendingCategoryStart = null;
  $("#random-category-modal").classList.add("hidden");
}

function startRandomCategoryTest() {
  const category = $("#random-category-select").value;
  if (!Object.hasOwn(RANDOM_TEST_CATEGORIES, category) || !pendingCategoryStart) return;
  if ($("#random-category-remember").checked) setUserStorageItem("roadwise-random-category", category);
  const pendingStart = pendingCategoryStart;
  closeRandomCategoryPicker();
  startTest(pendingStart.mode, pendingStart.topic, { ...pendingStart.options, category, skipPrompt: true });
}

function showTestResult() {
  $("#test-empty-state").classList.add("hidden");
  $("#topic-picker").classList.add("hidden");
  $("#question-layout").classList.add("hidden");
  $("#question-nav").classList.add("hidden");
  $(".progress-track").classList.add("hidden");
  $(".test-progress-label").classList.add("hidden");
  $("#test-result").classList.remove("hidden");
  $("#test-mode-label").textContent = state.mode === "ticket"
    ? `Результат · білет ${state.ticketNumber} · ${state.selectedCategory === "instructor" ? "іспит інструктора" : RANDOM_TEST_CATEGORIES[state.selectedCategory].label}`
    : "Результат тесту";
  updateBackButtonLabel(state.mode === "ticket" ? "До білетів" : "До меню");
  $("#result-back-button").dataset.view = state.mode === "ticket" ? "tickets" : "home";
  $("#result-back-button").innerHTML = state.mode === "ticket"
    ? "<span></span>До білетів<span></span>"
    : "<span></span>До меню<span></span>";
  $("#retry-button").querySelectorAll("span")[1].textContent = state.mode === "ticket" ? "Пройти білет ще раз" : "Пройти ще раз";
  renderResults();
  showView("test");
}

function renderTopicPicker() {
  const savedTests = readTopicTests();
  $("#topic-picker").innerHTML = `<p class="topic-picker-title">Питання з якої теми тренуємо?</p>${topics().map((topic) => {
    const available = isTopicAvailable(topic);
    const topicMeta = available ? `${topicEntry(topic).count} питань` : '<svg xmlns="http://www.w3.org/2000/svg" width="14px" height="14px" viewBox="0 0 2048 2048"><path fill="#3d8f68" d="M837 844q-23 37-53 67t-68 54l51 124l-118 48l-51-123q-40 10-86 10t-86-10l-51 123l-118-48l51-124q-37-23-67-53t-54-68L63 895L15 777l123-51q-10-40-10-86t10-86L15 503l48-118l124 51q46-75 121-121l-51-124l118-48l51 123q40-10 86-10t86 10l51-123l118 48l-51 124q75 46 121 121l124-51l48 118l-123 51q10 40 10 86t-10 86l123 51l-48 118zm-325 52q53 0 99-20t82-55t55-81t20-100q0-53-20-99t-55-82t-81-55t-100-20q-53 0-99 20t-82 55t-55 81t-20 100q0 53 20 99t55 82t81 55t100 20m1408 448q0 55-14 111l137 56l-48 119l-138-57q-59 98-156 156l57 137l-119 49l-56-137q-56 14-111 14t-111-14l-56 137l-119-49l57-137q-98-58-156-156l-138 57l-48-119l137-56q-14-56-14-111t14-111l-137-56l48-119l138 57q58-97 156-156l-57-138l119-48l56 137q56-14 111-14t111 14l56-137l119 48l-57 138q97 59 156 156l138-57l48 119l-137 56q14 56 14 111m-448 320q66 0 124-25t101-68t69-102t26-125t-25-124t-69-101t-102-69t-124-26t-124 25t-102 69t-69 102t-25 124t25 124t68 102t102 69t125 25"/></svg> У розробці';
    const developmentNote = available ? "" : "<small>Ми вже працюємо над цією темою.</small>";
    const topicProgress = state.topicProgress[topicId(topic)];
    const progress = topicProgress?.status;
    const isPerfect = progress === "completed" && !topicProgress.mistakes;
    const progressClass = progress === "completed" ? (isPerfect ? "is-completed-perfect" : "is-completed") : progress === "started" ? "is-started" : "";
    const completedPercent = Number.isFinite(topicProgress?.percent) ? ` · ${topicProgress.percent}%` : "";
    const saved = savedTests.find((test) => test.topic === topic);
    const answered = saved?.questions.filter((question) => question.userAnswer !== undefined).length;
    const progressBadge = saved ? `<span class="topic-progress-badge started">${answered}/${saved.questions.length} відповідей</span>` : progress === "completed" ? `<span class="topic-progress-badge ${isPerfect ? "perfect" : "completed"}">${isPerfect ? "Відмінно" : `Завершено · ${topicProgress.mistakes} помилок${completedPercent}`}</span>` : progress === "started" ? '<span class="topic-progress-badge started">Почато</span>' : "";
    return `<button type="button" class="${topic === state.topic ? "is-selected" : ""} ${available ? "" : "is-unavailable"} ${progressClass}" data-topic="${topic}" ${available ? "" : "disabled"}><span class="topic-picker-name">${topic}${developmentNote}${progressBadge}</span><span class="locked-dev" style="flex-shrink: 0;">${topicMeta}</span></button>`;
  }).join("")}`;
  $("#topic-picker").querySelectorAll("button:not(:disabled)").forEach((button) => button.addEventListener("click", () => requestTestStart("topic", button.dataset.topic)));
}

function returnToTopicPicker() {
  $("#question-layout").classList.add("hidden");
  $("#topic-picker").classList.remove("hidden");
  $(".question-nav").classList.add("hidden");
  $(".progress-track").classList.add("hidden");
  $(".test-progress-label").classList.add("hidden");
  $("#test-empty-state").classList.add("hidden");
  $("#test-mode-label").textContent = "Обери тему";
  renderTopicPicker();
  showView("test");
  updateBackButtonLabel("До меню");
}

function renderQuestion() {
  const question = state.currentTest[state.currentIndex];
  state.selectedAnswer = null;
  const elements = {
    progressBar: $("#progress-bar"),
    questionNav: $("#question-nav"),
    progressLabel: $(".test-progress-label"),
    questionTopic: $("#question-topic"),
    questionId: $("#question-id"),
    questionTitle: $("#question-title"),
    questionImageWrapper: $("#question-image-wrapper"),
    questionImage: $("#question-image"),
    questionImageFallback: $("#question-image-fallback"),
    questionImageFallbackText: $("#question-image-fallback-text"),
    questionImageRetryButton: $("#question-image-retry"),
    answersList: $("#answers-list"),
    showCorrectButton: $("#show-correct-button"),
    checkAnswerButton: $("#check-answer-button"),
    nextButton: $("#next-button"),
    previousButton: $("#previous-button"),
    actionBar: $("#question-action-bar"),
    reportButton: $("#report-button"),
    saveButton: $("#save-question-button"),
    saveButtonLabel: $("#save-button-label")
  };
  const missingElement = Object.entries(elements).find(([, element]) => !element);
  if (missingElement) throw new Error(`renderQuestion: не знайдено елемент ${missingElement[0]} у index.html`);

  elements.progressBar.style.width = `${((state.currentIndex + 1) / state.currentTest.length) * 100}%`;
  const answeredCount = state.currentTest.filter((item) => item.userAnswer !== undefined).length;
  elements.progressLabel.innerHTML = `<span class="test-progress-errors">${countWrongAnswers()}</span> / <span>${answeredCount}</span> / ${state.currentTest.length}`;
  elements.questionNav.innerHTML = state.currentTest.map((item, index) => {
    const status = item.userAnswer === undefined ? "" : item.userAnswer === item.correctAnswer ? "correct" : "wrong";
    return `<button type="button" class="question-nav-item ${status} ${index === state.currentIndex ? "active" : ""}" data-question-index="${index}" aria-label="Питання ${index + 1}">${index + 1}</button>`;
  }).join("");
  scrollActiveQuestionNavIntoView();
  elements.questionTopic.textContent = question.topic;
  elements.questionId.textContent = question.id;
  elements.questionTitle.textContent = question.question;
  elements.questionImageWrapper.classList.toggle("hidden", !question.image);
  if (question.image) {
    loadQuestionImage(elements, question);
  } else {
    elements.questionImage.removeAttribute("src");
  }
  elements.reportButton.dataset.questionId = question.id;
  const isSaved = isQuestionSaved(question.id);
  elements.saveButton.classList.toggle("is-saved", isSaved);
  elements.saveButtonLabel.textContent = isSaved ? "Збережено" : "Зберегти";
  elements.saveButton.onclick = () => {
    toggleSavedQuestion(question);
    const nowSaved = isQuestionSaved(question.id);
    elements.saveButton.classList.toggle("is-saved", nowSaved);
    elements.saveButtonLabel.textContent = nowSaved ? "Збережено" : "Зберегти";
  };
  elements.answersList.innerHTML = question.answers.map((answer, index) => {
    const isSelected = question.userAnswer === index;
    const isCorrectAnswerRevealed = question.showCorrectAnswer && index === question.correctAnswer;
    const answerState = isSelected ? question.userAnswer === question.correctAnswer ? "selected answer-correct" : "selected answer-wrong" : isCorrectAnswerRevealed ? "answer-correct answer-revealed" : "";
    const answered = question.userAnswer !== undefined;
    return `<button class="answer-option ${answerState}" type="button" data-answer="${index}" ${answered ? "disabled" : ""} aria-pressed="${isSelected}"><span class="answer-number">${index + 1}</span><span>${answer}</span></button>`;
  }).join("");
  const answeredIncorrectly = question.userAnswer !== undefined && question.userAnswer !== question.correctAnswer;
  elements.showCorrectButton.classList.toggle("hidden", !answeredIncorrectly || question.showCorrectAnswer);
  elements.nextButton.disabled = question.userAnswer === undefined;
  elements.previousButton.disabled = state.currentIndex === 0;
  
  // Handle answer mode and visibility of check button
  if (state.answerMode === "check") {
    // Check mode: show check button while answer is pending, then show next button
    if (question.userAnswer !== undefined && !question.showCorrectAnswer) {
      elements.checkAnswerButton.classList.add("is-active");
      elements.checkAnswerButton.disabled = false;
      elements.nextButton.disabled = true;
    } else if (question.showCorrectAnswer) {
      elements.checkAnswerButton.classList.remove("is-active");
      elements.checkAnswerButton.disabled = true;
      elements.nextButton.disabled = false;
    } else {
      elements.checkAnswerButton.classList.remove("is-active");
      elements.checkAnswerButton.disabled = true;
      elements.nextButton.disabled = true;
    }
  } else {
    // Instant or auto-correct mode: always disable check button and always show next
    elements.checkAnswerButton.classList.remove("is-active");
    elements.checkAnswerButton.disabled = true;
  }
  
  // Show or hide the action bar based on whether a question has been answered
  if (question.userAnswer !== undefined) {
    elements.actionBar.classList.remove("hidden");
    elements.actionBar.classList.add("is-visible");
  } else {
    elements.actionBar.classList.remove("is-visible");
    elements.actionBar.classList.add("hidden");
  }
  
  elements.nextButton.innerHTML = state.currentIndex === state.currentTest.length - 1 ? "<span></span> Завершити тест <span>✓</span>" : `<span></span> Наступне питання <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 20 20"><title>arrow-next-ltr</title><path fill="currentColor" d="M18 9.804v1.392l-5.688 5.883l-1.436-1.39L14.93 11.5H1v-2h13.923l-4.047-4.165l1.434-1.394z"/></svg>`;
  elements.questionNav.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => { state.currentIndex = Number(button.dataset.questionIndex); saveCurrentTestProgress(); renderQuestion(); }));
  elements.answersList.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    if (question.userAnswer !== undefined) return;
    const answer = Number(button.dataset.answer);
    
    // Set the answer
    question.userAnswer = answer;
    state.selectedAnswer = answer;
    
    // Update button styles
    elements.answersList.querySelectorAll("button").forEach((item) => item.classList.remove("selected", "answer-correct", "answer-wrong"));
    button.classList.add("selected", answer === question.correctAnswer ? "answer-correct" : "answer-wrong");
    
    // Update navigation button states
    elements.nextButton.disabled = false;
    elements.previousButton.disabled = state.currentIndex === 0;
    
    // Show action bar
    elements.actionBar.classList.remove("hidden");
    elements.actionBar.classList.add("is-visible");
    
    // Update other UI
    if (state.mode === "topic" && state.topic) markTopicStarted(state.topic);
    saveCurrentTestProgress();
    elements.showCorrectButton.classList.toggle("hidden", answer === question.correctAnswer);
    renderQuestionNav();
    maybeShowExamFailedNotice();
    
    // Handle auto-advance based on answer mode
    if (state.answerMode === "auto-correct" && answer === question.correctAnswer) {
      // Auto-advance after correct answer
      const currentTest = state.currentTest;
      setTimeout(() => {
        if (state.currentTest !== currentTest || !$("#leave-test-modal").classList.contains("hidden")) return;
        if (state.currentIndex < state.currentTest.length - 1) {
          state.currentIndex += 1;
          saveCurrentTestProgress();
          renderQuestion();
        } else {
          // Last question - finish test
          finishTest();
        }
      }, 500); // Small delay to show correct answer
    }
  }));
  
  elements.showCorrectButton.onclick = () => {
    if (question.userAnswer === undefined || question.userAnswer === question.correctAnswer) return;
    question.showCorrectAnswer = true;
    renderQuestion();
  };
}

const EXAM_PASS_PERCENT = 90;
const MAX_MISTAKES_INSTRUCTOR = 6;

function isExamPassed(correct, total) {
  return total > 0 && (correct / total) * 100 >= EXAM_PASS_PERCENT;
}

function countWrongAnswers() {
  return state.currentTest.filter((question) => question.userAnswer !== undefined && question.userAnswer !== question.correctAnswer).length;
}

function maybeShowExamFailedNotice() {
  if (state.mode !== "random" || state.examFailed) return;
  const wrongAnswers = countWrongAnswers();
  if (!isExamPassed(state.currentTest.length - wrongAnswers, state.currentTest.length)) {
    state.examFailed = true;
    $("#exam-failed-description").textContent = `Ви припустилися ${wrongAnswers} ${pluralizeUk(wrongAnswers, "помилки", "помилок", "помилок")} — це понад 10% питань, тому за правилами реального іспиту він вважається не складеним. Бажаєте продовжити тест? Усі ${state.currentTest.length} питань буде зараховано.`;
    $("#exam-failed-modal").classList.remove("hidden");
  }
}

function openReportModal() {
  const question = state.currentTest[state.currentIndex];
  $("#report-question").textContent = `${question.id}: ${question.question}`;
  $("#report-message").value = "";
  $("#report-status").textContent = "";
  $("#report-status").className = "report-status";
  $("#report-modal").classList.remove("hidden");
  $("#report-message").focus();
}

function closeReportModal() { $("#report-modal").classList.add("hidden"); }

async function submitReport(event) {
  event.preventDefault();
  const question = state.currentTest[state.currentIndex];
  const message = $("#report-message").value.trim();
  const submitButton = $("#report-submit");
  const status = $("#report-status");
  if (!message) return;
  submitButton.disabled = true;
  status.textContent = "Надсилаємо...";
  status.className = "report-status";
  try {
    const response = await fetch("api/report-question", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, question: { id: question.id, topic: question.topic, text: question.question, selectedAnswer: question.userAnswer === undefined ? null : question.answers[question.userAnswer] } })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Не вдалося надіслати повідомлення");
    status.textContent = "Дякуємо! Повідомлення надіслано.";
    status.className = "report-status is-success";
    setTimeout(closeReportModal, 1200);
  } catch (error) {
    status.textContent = error.message;
    status.className = "report-status is-error";
  } finally { submitButton.disabled = false; }
}

async function submitFeedback(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#feedback-message").value.trim();
  const contact = $("#feedback-contact").value.trim();
  const submitButton = $("#feedback-submit");
  const status = $("#feedback-status");
  if (!message) return;
  submitButton.disabled = true;
  status.textContent = "Надсилаємо...";
  status.className = "report-status";
  try {
    const response = await fetch("api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, contact })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Не вдалося надіслати повідомлення");
    form.reset();
    status.textContent = "Дякуємо! Повідомлення надіслано. Ми зв’яжемося з вами якнайшвидше.";
    status.className = "report-status is-success";
  } catch (error) {
    status.textContent = error.message;
    status.className = "report-status is-error";
  } finally {
    submitButton.disabled = false;
  }
}

function scrollActiveQuestionNavIntoView() {
  const activeButton = $("#question-nav .question-nav-item.active");
  if (activeButton) activeButton.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
}

function renderQuestionNav() {
  const questionNav = $("#question-nav");
  questionNav.querySelectorAll("button").forEach((button, index) => {
    const question = state.currentTest[index];
    button.className = `question-nav-item ${question.userAnswer === undefined ? "" : question.userAnswer === question.correctAnswer ? "correct" : "wrong"} ${index === state.currentIndex ? "active" : ""}`;
  });
  scrollActiveQuestionNavIntoView();
}

function finishTest() {
  if (!state.currentTest.length || !$("#test-result").classList.contains("hidden")) return;
  cancelLeaveTest();
  const answers = state.currentTest.map((question) => question.userAnswer);
  const correct = answers.filter((answer, index) => answer === state.currentTest[index].correctAnswer).length;
  const wrongQuestions = state.currentTest.filter((question) => question.userAnswer !== question.correctAnswer);
  const correctQuestionIds = new Set(state.currentTest.filter((question) => question.userAnswer === question.correctAnswer).map((question) => question.id));
  state.errors = state.errors.filter((id) => !correctQuestionIds.has(id));
  wrongQuestions.forEach((question) => { if (!state.errors.includes(question.id)) state.errors.push(question.id); });
  const percent = Math.round((correct / state.currentTest.length) * 100);
  const passed = isExamPassed(correct, state.currentTest.length);
  state.lastResult = { correct, total: state.currentTest.length, percent, wrongQuestions, passed };
  const completedAt = new Date().toISOString();
  state.history.push({ percent, correct, total: state.currentTest.length, passed, mode: state.mode, category: state.selectedCategory, ticket: state.ticketNumber, date: completedAt });
  if (state.mode === "topic" && state.topic) {
    saveCompletedTopicTest({ topic: state.topic, questions: state.currentTest, result: { correct, total: state.currentTest.length, passed, durationMs: null } });
    markTopicCompleted(state.topic, wrongQuestions.length, percent);
  }
  if (state.mode === "ticket" && state.selectedCategory && state.ticketNumber !== null) {
    const categoryProgress = state.ticketProgress[state.selectedCategory] || {};
    state.ticketProgress[state.selectedCategory] = {
      ...categoryProgress,
      [state.ticketNumber]: { correct, mistakes: wrongQuestions.length, passed, completedAt }
    };
    setUserStorageItem("roadwise-ticket-progress", JSON.stringify(state.ticketProgress));
  }
  trackAnalyticsEvent("test_completed", { mode: state.mode, topic: state.topic || "all", category: state.activeInstructorTest ? "instructor" : state.selectedCategory, ticket: state.ticketNumber, total: state.currentTest.length, correct });
  if (["random", "ticket", "topic", "saved"].includes(state.mode)) {
    const score = {
      completionId: crypto.randomUUID(),
      mode: state.mode,
      total: state.currentTest.length,
      correct,
      ...(state.mode === "topic" ? { topic: state.topic } : {}),
      ...(state.mode === "ticket" ? { category: state.selectedCategory, ticket: state.ticketNumber } : {})
    };
    void trackLeaderboardScore(score);
  }
  stopExamTimer();
  clearCurrentTestProgress();
  if (state.mode === "topic" && state.topic) removeTopicTest(state.topic);
  saveProgress();
  updateNavBadge();
  renderHome();
  showTestResult();
}

function renderResults() {
  const result = state.lastResult; $("#result-percent").textContent = `${result.percent}%`; $("#correct-count").textContent = result.correct; $("#wrong-count").textContent = result.total - result.correct; $("#result-total").textContent = result.total;
  $("#result-percent-label").textContent = "результат";
  $("#result-breakdown").classList.remove("hidden");
  $("#results-title").textContent = state.mode === "ticket"
    ? result.passed ? "Білет складено!" : "Білет не складено."
    : !result.passed ? "Іспит не складено." : result.percent >= 80 ? "Відмінний результат." : result.percent >= 50 ? "Гарний старт." : "Є над чим попрацювати.";
  $("#results-subtitle").textContent = state.mode === "ticket"
    ? `Правильних відповідей: ${result.correct} з ${result.total}. ${result.passed ? "Результат білета збережено." : `Допущено ${result.total - result.correct} помилок. Для складання потрібно щонайменше ${EXAM_PASS_PERCENT}% правильних відповідей.`}`
    : result.passed ? `Правильних відповідей: ${result.correct} з ${result.total}. Результат збережено локально.` : `Правильних відповідей: ${result.correct} з ${result.total}. Допущено ${result.total - result.correct} помилок (для складання іспиту потрібно щонайменше ${EXAM_PASS_PERCENT}% правильних відповідей). Результат збережено локально.`;
  $("#mistakes-preview").innerHTML = result.wrongQuestions.length ? `<p class="eyebrow">Питання для повторення</p>${result.wrongQuestions.map((question) => `<div class="mistake-item"><strong>${question.question}</strong><span>${question.topic}</span></div>`).join("")}` : `<p class="eyebrow">Без помилок</p><p>Усі відповіді правильні. Так тримати.</p>`;
}

function pluralizeUk(count, one, few, many) {
  const mod10 = count % 10; const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function renderResultsView() {
  const hasHistory = state.history.length > 0;
  const showEmpty = !hasHistory;
  $("#results-empty-state").classList.toggle("hidden", !showEmpty);
  $("#results-stats").classList.toggle("hidden", showEmpty);
  $("#weekly-stats").classList.toggle("hidden", !hasHistory);
  $("#weekly-stats-empty").classList.toggle("hidden", hasHistory);
  if (hasHistory) renderWeeklyStatsChart();
  else $("#weekly-stats-chart").replaceChildren();
  if (showEmpty) return;
  $("#results-actions").classList.add("hidden");
  const totalTests = state.history.length;
  const totalQuestions = state.history.reduce((sum, item) => sum + (item.total || 0), 0);
  const totalCorrect = state.history.reduce((sum, item) => sum + (item.correct || 0), 0);
  const passedExams = state.history.filter((item) => item.passed !== undefined ? item.passed : item.percent >= 90).length;
  const failedExams = totalTests - passedExams;
  const totalErrors = totalQuestions - totalCorrect;
  const testsWord = pluralizeUk(totalTests, "тест", "тести", "тестів");
  $("#results-title").textContent = "Твоя статистика";
  $("#results-subtitle").textContent = `Пройдено ${totalTests} ${testsWord}. Результат збережено локально.`;
  $("#stat-total-tests").textContent = totalTests;
  $("#stat-total-questions").textContent = totalQuestions;
  $("#stat-total-correct").textContent = totalCorrect;
  $("#stat-exams-passed-failed").innerHTML = `<span style="color: #449E48;">${passedExams}</span> / <span style="color: #E64444;">${failedExams}</span>`;
  $("#stat-total-errors").textContent = totalErrors;
  $("#stat-errors-review").textContent = state.errors.length;
  $("#mistakes-preview").innerHTML = state.errors.length ? `<p class="eyebrow">Незавершені помилки</p><p>У тебе ${state.errors.length} питань для повторення.</p>` : `<p class="eyebrow">Без помилок</p><p>Немає збережених помилок для повторення.</p>`;
}

function renderWeeklyStatsChart() {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setHours(12, 0, 0, 0);
    date.setDate(today.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return { date, key, topic: 0, ticket: 0, exams: 0, total: 0, failed: 0 };
  });
  const daysByKey = new Map(days.map((day) => [day.key, day]));

  state.history.forEach((entry) => {
    const date = new Date(entry.date);
    if (Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const day = daysByKey.get(key);
    if (!day) return;
    day.total += 1;
    if (entry.mode === "topic") day.topic += 1;
    else if (entry.mode === "ticket") day.ticket += 1;
    else if (entry.mode === "random" || !entry.mode) {
      day.exams += 1;
      if (!(entry.passed ?? entry.percent >= EXAM_PASS_PERCENT)) day.failed += 1;
    }
  });

  const weeklyMaximum = Math.max(1, ...days.map((day) => day.total));
  const formatter = new Intl.DateTimeFormat("uk-UA", { weekday: "short", day: "numeric", month: "short" });
  const barKinds = ["topic", "ticket", "exams", "total", "failed"];
  const barLabels = { topic: "За темами", ticket: "Білети", exams: "Іспити", total: "Усього", failed: "Не складено" };
  $("#weekly-stats-chart").innerHTML = days.map((day) => {
    const label = formatter.format(day.date);
    const counts = barKinds.map((kind) => day[kind]);
    const bars = barKinds.map((kind) => {
      const count = day[kind];
      const height = Math.max(count ? 8 : 2, count / weeklyMaximum * 100);
      return `<span class="weekly-bar weekly-bar-${kind}" title="${barLabels[kind]}: ${count}" style="height: ${height}%"></span>`;
    }).join("");
    const totalLabel = pluralizeUk(day.total, "тест", "тести", "тестів");
    const failedLabel = pluralizeUk(day.failed, "іспит", "іспити", "іспитів");
    return `<div class="weekly-chart-day" aria-label="${label}: ${day.total} ${totalLabel}, ${day.failed} ${failedLabel} не складено"><div class="weekly-chart-bars">${bars}</div><div class="weekly-chart-counts">${counts.map((count) => `<span>${count}</span>`).join("")}</div><div class="weekly-chart-label">${label}</div></div>`;
  }).join("");
}

function init() {
  if (state.history.length > 0 && localStorage.getItem("roadwise-version-announcement-seen") !== "1") {
    const announcement = $("#version-announcement-modal");
    const tryButton = $("#version-announcement-try");
    announcement.classList.remove("hidden");
    document.body.classList.add("version-announcement-open");
    tryButton.focus();
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (event.key === "Tab") {
        event.preventDefault();
        tryButton.focus();
      }
    });
    tryButton.addEventListener("click", () => {
      setUserStorageItem("roadwise-version-announcement-seen", "1");
      setUserStorageItem("roadwise-version-preference", "updated");
      window.location.assign("/v3/");
    });
  }
  leaderboardInvite = initLeaderboardInvite({ openNameModal, pluralizeUk });
  initExpressTest({
    getTopics: () => {
      if (!state.topicCatalog.length) throw new Error("Зачекай, поки завантажаться теми, і спробуй ще раз.");
      return availableTopicCatalog().filter((topic) => {
        const progress = state.topicProgress[topic.file.replace(/\.json$/, "")];
        return progress?.status === "completed" && progress.percent >= 90;
      });
    },
    getTicketProgress: () => state.ticketProgress,
    loadTopicQuestions,
    loadTicket,
    loadLeaderboard,
    trackAnalyticsEvent,
    reportClientError,
    showAppError
  });
  renderLeaderboardRows([]);
  const sidebarToggle = $("#sidebar-toggle");
  const appShell = $(".app-shell");
  if (sidebarToggle && appShell) {
    const isMobile = () => window.matchMedia("(max-width: 800px)").matches;
    let mobileMode = isMobile();
    const syncSidebarToggle = () => {
      const mobile = isMobile();
      if (mobile !== mobileMode) {
        appShell.classList.remove("sidebar-expanded");
        mobileMode = mobile;
      }
      const expanded = mobile ? appShell.classList.contains("sidebar-expanded") : true;
      appShell.classList.remove("sidebar-collapsed");
      sidebarToggle.setAttribute("aria-expanded", String(expanded));
      sidebarToggle.setAttribute("aria-label", expanded ? "Згорнути навігацію" : "Розгорнути навігацію");
      appShell.classList.toggle("sidebar-expanded", expanded);
    };
    sidebarToggle.addEventListener("click", () => {
      if (isMobile()) appShell.classList.toggle("sidebar-expanded");
      syncSidebarToggle();
    });
    appShell.addEventListener("click", (event) => {
      if (event.target === appShell && isMobile() && appShell.classList.contains("sidebar-expanded")) {
        appShell.classList.remove("sidebar-expanded");
        syncSidebarToggle();
      }
    });
    window.addEventListener("resize", syncSidebarToggle);
    syncSidebarToggle();
  }
  const instructorModeToggle = $("#instructor-mode-toggle");
  instructorModeToggle.checked = state.instructorMode;
  instructorModeToggle.addEventListener("change", (event) => {
    state.instructorMode = event.currentTarget.checked;
    setUserStorageItem("roadwise-instructor-mode", state.instructorMode ? "1" : "0");
    renderHome();
    if ($("#tickets-view").classList.contains("is-visible")) {
      state.ticketCategory = null;
      void renderTickets();
    }
  });
  $("#random-category-select").insertAdjacentHTML("beforeend", Object.entries(RANDOM_TEST_CATEGORIES)
    .map(([key, option]) => `<option value="${key}">${option.label}</option>`).join(""));
  $("#random-category-select").addEventListener("change", (event) => {
    $("#random-category-start").disabled = !Object.hasOwn(RANDOM_TEST_CATEGORIES, event.currentTarget.value);
  });
  $("#random-category-start").addEventListener("click", startRandomCategoryTest);
  $("#random-category-cancel").addEventListener("click", closeRandomCategoryPicker);
  $("#random-category-modal").addEventListener("click", (event) => {
    if (event.target.id === "random-category-modal") closeRandomCategoryPicker();
  });
  $("#tickets-category-back").addEventListener("click", () => void renderTickets(null));
  $("#leave-test-cancel").addEventListener("click", cancelLeaveTest);
  $("#leave-test-confirm").addEventListener("click", confirmLeaveTest);
  document.addEventListener("click", (event) => {
    const versionLink = event.target.closest("[data-site-version]");
    if (versionLink) {
      setUserStorageItem("roadwise-version-preference", versionLink.dataset.siteVersion);
      return;
    }
    const backButton = event.target.closest(".back-button");
    if (backButton) {
      if (state.mode === "ticket") requestLeaveTest("tickets");
      else if (state.mode === "topic" && state.topic && $("#topic-picker").classList.contains("hidden")) returnToTopicPicker();
      else requestLeaveTest("home");
      return;
    }
    const categoryCard = event.target.closest("[data-ticket-category]");
    if (categoryCard) {
      void renderTickets(categoryCard.dataset.ticketCategory);
      return;
    }
    const ticketCard = event.target.closest("[data-ticket-number]");
    if (ticketCard && state.ticketCategory) {
      requestTestStart("ticket", null, {
        category: state.ticketCategory,
        ticket: Number(ticketCard.dataset.ticketNumber),
      });
      return;
    }
    const modeButton = event.target.closest("[data-mode]");
    if (modeButton) { if (modeButton.dataset.mode === "topic") startTest("topic", null, { skipPrompt: true }); else requestTestStart(modeButton.dataset.mode); }
    const viewLink = event.target.closest("[data-view]");
    if (viewLink && !viewLink.dataset.mode) {
      if (requestLeaveTest(viewLink.dataset.view)) event.preventDefault();
    }
  });
  $("#check-answer-button").addEventListener("click", () => {
    const question = state.currentTest[state.currentIndex];
    if (question.userAnswer !== undefined) {
      question.showCorrectAnswer = true;
      renderQuestion();
    }
  });
  $("#next-button").addEventListener("click", () => { if (state.currentIndex === state.currentTest.length - 1) finishTest(); else { state.currentIndex += 1; saveCurrentTestProgress(); renderQuestion(); } });
  $("#previous-button").addEventListener("click", () => { if (state.currentIndex > 0) { state.currentIndex -= 1; saveCurrentTestProgress(); renderQuestion(); } });
  $("#retry-button").addEventListener("click", () => startTest(state.mode, state.topic, {
    category: state.selectedCategory,
    ticket: state.ticketNumber,
    skipPrompt: true,
  }));
  $("#test-timer").addEventListener("click", toggleExamTimerVisibility);
  $("#report-button").addEventListener("click", openReportModal);
  $("#report-close").addEventListener("click", closeReportModal);
  $("#report-form").addEventListener("submit", submitReport);
  $("#feedback-form").addEventListener("submit", submitFeedback);
  $("#exam-failed-continue").addEventListener("click", () => $("#exam-failed-modal").classList.add("hidden"));
  $("#saved-clear-all").addEventListener("click", openSavedClearModal);
  $("#saved-clear-close").addEventListener("click", () => closeSavedClearModal());
  $("#saved-clear-cancel").addEventListener("click", () => closeSavedClearModal());
  $("#saved-clear-confirm").addEventListener("click", () => {
    closeSavedClearModal(false);
    clearSavedQuestions();
    $("#saved-empty-heading").focus();
  });
  $("#saved-clear-modal").addEventListener("click", (event) => {
    if (event.target.id === "saved-clear-modal") closeSavedClearModal();
  });
  $("#app-status-retry").addEventListener("click", () => {
    if (state.retryAction) state.retryAction();
    else loadQuestions().catch(handleInitialLoadError);
  });
  $("#app-status-close").addEventListener("click", clearAppError);
  $("#report-modal").addEventListener("click", (event) => { if (event.target.id === "report-modal") closeReportModal(); });
  $("#resume-toast-button").addEventListener("click", () => resumeSavedTest(resumeToastTest));
  $("#resume-toast-close").addEventListener("click", () => $("#resume-toast").classList.add("hidden"));
  $("#restart-close").addEventListener("click", closeRestartModal);
  $("#restart-cancel").addEventListener("click", closeRestartModal);
  $("#restart-new").addEventListener("click", () => startPendingTest(true));
  $("#restart-continue").addEventListener("click", () => resumeSavedTest());
  $("#restart-modal").addEventListener("click", (event) => { if (event.target.id === "restart-modal") closeRestartModal(); });
  $("#rating-close").addEventListener("click", closeRatingPrompt);
  $("#rating-modal").addEventListener("click", (event) => { if (event.target.id === "rating-modal") closeRatingPrompt(); });
  $("#rating-confirm").addEventListener("click", confirmRating);
  $("#profile-name-button").addEventListener("click", openNameModal);
  $("#name-form").addEventListener("submit", saveProfileName);
  $("#name-later-button").addEventListener("click", closeNameModal);
  $("#name-modal").addEventListener("click", (event) => { if (event.target.id === "name-modal") closeNameModal(); });
  $("#leaderboard-welcome-close").addEventListener("click", closeLeaderboardWelcomeModal);
  $("#leaderboard-welcome-modal").addEventListener("click", (event) => {
    if (event.target.id === "leaderboard-welcome-modal") closeLeaderboardWelcomeModal();
  });
  document.querySelectorAll(".rating-star").forEach((star) => {
    star.addEventListener("mouseenter", () => updateRatingStars(Number(star.dataset.rating)));
    star.addEventListener("mouseleave", () => updateRatingStars(pendingRating || 0));
    star.addEventListener("click", () => setRating(Number(star.dataset.rating)));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!$("#leave-test-modal").classList.contains("hidden")) {
      cancelLeaveTest();
      return;
    }
    if (!$("#saved-clear-modal").classList.contains("hidden")) {
      closeSavedClearModal();
      return;
    }
    if (!$("#name-modal").classList.contains("hidden")) {
      closeNameModal();
      return;
    }
    if (!$("#leaderboard-welcome-modal").classList.contains("hidden")) {
      closeLeaderboardWelcomeModal();
      return;
    }
    closeReportModal();
    if (!$("#random-category-modal").classList.contains("hidden")) closeRandomCategoryPicker();
  });
  window.addEventListener("error", (event) => reportClientError(event.error || new Error(event.message)));
  window.addEventListener("unhandledrejection", (event) => reportClientError(event.reason || new Error("Unhandled promise rejection")));
  loadLeaderboard().then((data) => {
    if (!data.profile.name && data.profile.points < 15 && localStorage.getItem("roadwise-name-prompt-dismissed") !== "1") {
      window.setTimeout(() => {
        if (!leaderboardProfileName && leaderboardProfilePoints < 15 && localStorage.getItem("roadwise-name-prompt-dismissed") !== "1") openNameModal();
      }, 650);
    }
  }).catch((error) => {
    $("#leaderboard-status").textContent = "Не вдалося завантажити рейтинг. Спробуй оновити сторінку.";
    $("#leaderboard-status").classList.remove("hidden");
    reportClientError(error);
  });
  loadQuestions().then(() => { showResumeToast(); }).catch(handleInitialLoadError);
}

function handleInitialLoadError(error) {
  console.error(error);
  reportClientError(error);
  $("#question-title").textContent = "Питання тимчасово недоступні";
  showAppError("Не вдалося завантажити базу питань. Перевір з'єднання та спробуй ще раз.", loadQuestions);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();