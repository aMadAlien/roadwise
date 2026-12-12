import { RANDOM_TEST_CATEGORIES } from "./available-topics.js";
import { setUserStorageItem } from "./user-storage.js";

const STORAGE_KEY = "roadwise-express-test";
const DAY = 24 * 60 * 60 * 1000;
const DURATION = 5 * 60 * 1000;
const COUNT = 5;

export function eligibleTickets(progress) {
  const tickets = [];
  for (const [key, value] of Object.entries(progress)) {
    const entries = key.includes(":") ? [[key, value]] : Object.entries(value || {}).map(([number, item]) => [`${key}:${number}`, item]);
    for (const [id, item] of entries) {
      const [category, number] = id.split(":");
      const total = item?.correct + item?.mistakes;
      if ((category === "instructor" || Object.hasOwn(RANDOM_TEST_CATEGORIES, category)) &&
          Number.isInteger(item?.correct) && item.correct >= 0 && Number.isInteger(item?.mistakes) && item.mistakes >= 0 && total > 0 &&
          item.correct / total >= 0.9 && Number.isInteger(Number(number)) && Number(number) > 0) {
        tickets.push({ category, number: Number(number) });
      }
    }
  }
  return tickets;
}

export function chooseQuestions(questions, random = Math.random) {
  const unique = new Map();
  for (const question of questions) {
    if (question && typeof question.id === "string" && typeof question.topic === "string" &&
        typeof question.question === "string" && Array.isArray(question.answers) &&
        question.answers.length > 1 && question.answers.every((answer) => typeof answer === "string") &&
        Number.isInteger(question.correctAnswer) && question.correctAnswer >= 0 && question.correctAnswer < question.answers.length) {
      unique.set(question.id, question);
    }
  }
  const pool = [...unique.values()];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, COUNT).map(({ userAnswer, pendingAnswer, showCorrectAnswer, ...question }) => question);
}

export function hasStartedExpressTest(data) {
  return data.hasStarted === true || Boolean(data.active || data.pending) || Number.isInteger(data.result);
}

export async function loadExpressQuestions(hasStarted, { getTopics, getTicketProgress, loadTopicQuestions, loadTicket }, fetchQuestions = fetch) {
  if (hasStarted) {
    const topics = getTopics();
    const tickets = eligibleTickets(getTicketProgress());
    if (topics.length || tickets.length) {
      return (await Promise.all([
        ...topics.map(loadTopicQuestions),
        ...tickets.map(({ category, number }) => loadTicket(category, number))
      ])).flat();
    }
  }
  const response = await fetchQuestions("express-questions.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Не вдалося завантажити приклади питань (${response.status}).`);
  const questions = await response.json();
  if (!Array.isArray(questions)) throw new Error("Некоректний формат прикладів питань.");
  return questions;
}

export function initExpressTest({ getTopics, getTicketProgress, loadTopicQuestions, loadTicket, loadLeaderboard, trackAnalyticsEvent, reportClientError, showAppError }) {
  const widget = document.querySelector("#express-widget");
  const tab = document.querySelector("#express-tab");
  const panel = document.querySelector("#express-panel");
  const content = document.querySelector("#express-content");
  let data;
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch (error) {
    reportClientError(error);
    showAppError("Не вдалося прочитати стан експрес-тесту. Перевір дані браузера.");
    return;
  }
  let opened = false;
  let busy = false;

  function save() {
    setUserStorageItem(STORAGE_KEY, JSON.stringify(data));
  }

  function setOpen(open) {
    opened = open;
    panel.hidden = !open;
    tab.setAttribute("aria-expanded", String(open));
    tab.classList.remove("is-wiggling");
    if (open) {
      render();
      document.querySelector("#express-close").focus();
    }
    else {
      tab.focus();
      refresh();
    }
  }

  function refresh() {
    const available = data.active || data.pending || !data.suppressedAt || Date.now() - data.suppressedAt >= DAY;
    if (widget.hidden && available) tab.classList.add("is-wiggling");
    widget.hidden = !available && !opened;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, className = "express-button") {
    const node = element("button", text, className);
    node.type = "button";
    node.disabled = busy;
    node.addEventListener("click", action);
    return node;
  }

  async function sendScore() {
    if (!data.pending || busy) return;
    busy = true;
    try {
      const response = await fetch("api/leaderboard/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data.pending)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Помилка рейтингу (${response.status}).`);
      delete data.pending;
      data.scoreStatus = result.duplicate ? "Результат уже збережено в рейтингу." : `Отримай обіцяні пряники і постав підпись здєсь і підпись здєсь.`;
      save();
      try {
        await loadLeaderboard();
      } catch (error) {
        reportClientError(error);
        data.scoreStatus += " Не вдалося оновити відображення рейтингу.";
      }
    } catch (error) {
      reportClientError(error);
      data.scoreStatus = error instanceof Error ? `Не вдалося зарахувати пряники: ${error.message}` : "Не вдалося зарахувати пряники. Спробуй ще раз.";
    } finally {
      busy = false;
      if (opened) render();
      refresh();
    }
  }

  function finish() {
    if (!data.active) return;
    const correct = data.active.questions.filter((question) => question.userAnswer === question.correctAnswer).length;
    data.pending = { completionId: data.active.id, mode: "express", total: COUNT, correct };
    data.result = correct;
    data.suppressedAt = Date.now();
    delete data.active;
    delete data.declined;
    data.scoreStatus = "Зберігаємо результат у рейтингу…";
    save();
    trackAnalyticsEvent("test_completed", { mode: "express", topic: "all", total: COUNT, correct });
    if (opened) render();
    void sendScore();
  }

  async function start() {
    if (busy || data.active || data.pending) return;
    busy = true;
    render();
    try {
      const questions = await loadExpressQuestions(hasStartedExpressTest(data), {
        getTopics, getTicketProgress, loadTopicQuestions, loadTicket
      });
      const selected = chooseQuestions(questions);
      if (selected.length !== COUNT) throw new Error("Для експрес-тесту потрібно щонайменше 5 різних питань із правильними відповідями.");
      data.active = { id: crypto.randomUUID(), startedAt: Date.now(), questions: selected, index: 0 };
      data.hasStarted = true;
      delete data.result;
      delete data.scoreStatus;
      save();
      trackAnalyticsEvent("test_started", { mode: "express", topic: "all", total: COUNT });
    } catch (error) {
      reportClientError(error);
      data.error = error instanceof Error ? error.message : "Не вдалося почати експрес-тест.";
    } finally {
      busy = false;
      render();
    }
  }

  function answer(index) {
    if (!data.active) return;
    if (Date.now() - data.active.startedAt >= DURATION) {
      finish();
      return;
    }
    const question = data.active.questions[data.active.index];
    if (question.userAnswer !== undefined) return;
    question.userAnswer = index;
    if (data.active.index === COUNT - 1) {
      finish();
      return;
    }
    data.active.index += 1;
    save();
    render();
  }

  function render() {
    content.replaceChildren();
    if (data.active) {
      const remaining = Math.max(0, DURATION - (Date.now() - data.active.startedAt));
      const seconds = Math.ceil(remaining / 1000);
      content.append(element("p", `Питання ${data.active.index + 1} / ${COUNT} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, "express-meta"));
      const question = data.active.questions[data.active.index];
      content.append(element("h2", question.question));
      if (question.image) {
        const image = document.createElement("img");
        image.className = "express-image";
        image.src = question.image;
        image.alt = `Ілюстрація до питання ${question.id}`;
        content.append(image);
      }
      const answers = element("div", "", "express-answers");
      question.answers.forEach((text, index) => answers.append(button(text, () => answer(index), "express-answer")));
      content.append(answers);
      return;
    }
    if (data.result !== undefined && (data.pending || Date.now() - data.suppressedAt < DAY)) {
      content.append(element("h2", data.result === COUNT ? "Чудово! 5 із 5" : `Результат: ${data.result} із 5`));
      const message = data.result === COUNT
        ? "Ну ти очаровашка! Всі відповіді правильні!"
        : data.result >= 3
          ? "Є помилочки, але ідеальних немає. Не поставимо ж тобі двійку! Бачимо твої старання, тому за старання додамо 1 пряник."
          : "Цього разу пряників немає, але кожна спроба допомагає вчитися. Не здавайся!";
      content.append(element("p", message));
      content.append(element("p", data.scoreStatus || "", "express-meta"));
      if (data.pending) content.append(button(busy ? "Зберігаємо…" : "Повторити збереження", () => void sendScore()));
      return;
    }
    content.append(element("p", "5 питань · 5 хвилин", "express-meta"));
    content.append(element("h2", data.declined ? "Може, передумаєш?" : "Спробуй експрес-тест!"));
    content.append(element("p", "Маєш одну спробу: відповіси на всі питання правильно - отримаєш 2 пряники!"));
    if (data.error) content.append(element("p", data.error, "express-error"));
    content.append(button(busy ? "Завантажуємо…" : "Почати тест", () => { delete data.error; void start(); }));
    content.append(button("Не зараз", () => {
      data.suppressedAt = Date.now();
      data.declined = true;
      delete data.error;
      save();
      setOpen(false);
    }, "express-decline"));
  }

  tab.classList.add("is-wiggling");
  tab.addEventListener("click", () => setOpen(!opened));
  document.querySelector("#express-close").addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && opened) setOpen(false);
  });
  window.setInterval(() => {
    if (data.active && Date.now() - data.active.startedAt >= DURATION) finish();
    else if (opened && data.active) {
      const meta = content.querySelector(".express-meta");
      const seconds = Math.ceil(Math.max(0, DURATION - (Date.now() - data.active.startedAt)) / 1000);
      if (meta) meta.textContent = `Питання ${data.active.index + 1} / ${COUNT} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    }
    refresh();
  }, 1000);
  refresh();
  if (data.pending) void sendScore();
}
