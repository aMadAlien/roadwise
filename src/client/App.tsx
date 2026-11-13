import { useEffect, useMemo, useState, type FormEvent } from "react";
import { RANDOM_TEST_CATEGORIES } from "../../available-topics.js";
import { HomePage } from "./components/HomePage";
import { StatisticsPage } from "./components/StatisticsPage";
import { SettingsPage } from "./components/SettingsPage";
import { FeedbackPage } from "./components/FeedbackPage";
import { QuizPage } from "./components/QuizPage";
import { ResultPage } from "./components/ResultPage";
import { ErrorsPage } from "./components/ErrorsPage";
import { TicketsPage } from "./components/TicketsPage";
import { useReviewQuestions } from "./hooks/useReviewQuestions";
import { useStatistics } from "./hooks/useStatistics";
import { useTargetedSurvey } from "./hooks/useTargetedSurvey";
import { useTickets } from "./hooks/useTickets";
import { useTopicTests } from "./hooks/useTopicTests";
import { useQuiz } from "./hooks/useQuiz";
import { TopicsPage } from "./components/TopicsPage";
import { SavedPage } from "./components/SavedPage";
import { TargetedSurveyModal } from "./components/TargetedSurveyModal";
import { CategoryPickerModal, ExamFailedModal, ResumeTestModal, TicketsIntroModal } from "./components/TestModals";
import { BugReportThanksModal, RatingModal, ReportQuestionModal } from "./components/FeedbackModals";
import { ErrorNotice, LoadingNotice, VisitorThanksNotice } from "./components/Notices";
import { ClearSavedModal } from "./components/ClearSavedModal";
import { isSavedTopicTest, isTopicAvailable, shuffle } from "./quiz";
import { reportClientError } from "./services/clientError";
import { hasReachedTopicTestLimit } from "./services/topicTests";
import { CURRENT_TEST_KEY, readStorage } from "./storage";
import type { Question, RandomCategory, TopicEntry, View } from "./types";

function App() {
  const [view, setView] = useState<View>("home");
  const [topics, setTopics] = useState<TopicEntry[]>([]);
  const review = useReviewQuestions();
  const {
    errors, savedQuestions, errorQuestions, expandedSavedId, setExpandedSavedId,
    confirmClearSaved, setConfirmClearSaved, loadMistakeQuestions, loadErrorQuestions, clearErrorQuestions,
    toggleSavedQuestion, removeSavedQuestion, clearSavedQuestions,
  } = review;
  const { tickets, ticketProgress, loadTickets, recordTicketProgress } = useTickets();
  const topicTests = useTopicTests();
  const {
    topicProgress, lastOpenedTopic, prepareTopicTest,
  } = topicTests;
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportStatus, setReportStatus] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackContact, setFeedbackContact] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [timerHidden, setTimerHidden] = useState(() => localStorage.getItem("roadwise-timer-hidden") === "1");
  const [shareStatus, setShareStatus] = useState("");
  const [shareSending, setShareSending] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingStatus, setRatingStatus] = useState("");
  const [ticketsIntroOpen, setTicketsIntroOpen] = useState(false);
  const [promptsReady, setPromptsReady] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingTopic, setLoadingTopic] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [errorRetry, setErrorRetry] = useState<(() => void) | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [visitorThanksVisible, setVisitorThanksVisible] = useState(false);
  const [bugReportThanksOpen, setBugReportThanksOpen] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState<RandomCategory | "">("");
  const [rememberCategory, setRememberCategory] = useState(false);

  function showError(message: string, retry?: () => void) {
    setErrorMessage(message);
    setErrorRetry(() => retry ?? null);
  }

  function clearError() {
    setErrorMessage("");
    setErrorRetry(null);
  }

  const {
    history, selectedTopic, selectedTicket, selectedMode, questions, currentIndex, result, answerMode,
    interruptedTest, setInterruptedTest, pendingTopic, setPendingTopic, pendingMode, setPendingMode,
    pendingTicket, setPendingTicket, examFailedPrompt, setExamFailedPrompt, timerStartedAt, timerNow,
    currentQuestion, missedQuestions, answeredCount, incorrectCount, modeLabel,
    beginTopicTest, beginTest, resumeInterruptedTest, changeAnswerMode, answerQuestion, recordAnswer,
    goToQuestion, showCorrectAnswer, nextQuestion, returnToTopics, returnToCurrentList,
  } = useQuiz({
    view, setView, topics, review, topicTests, recordTicketProgress, showError, clearError,
    checkTargetedSurvey: () => checkTargetedSurvey(),
  });

  function retryCatalogLoad() {
    clearError();
    setLoading(true);
    setCatalogAttempt((attempt) => attempt + 1);
  }

  function reportVisitorThanksReaction(action: "please" | "close") {
    setVisitorThanksVisible(false);
    void fetch("/api/visitor-thanks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
      keepalive: true,
    }).then((response) => {
      if (!response.ok) throw new Error(`Visitor thanks reaction failed (${response.status}).`);
    }).catch((error: unknown) => console.error("Could not record visitor thanks reaction.", error));
  }

  useEffect(() => {
    let active = true;
    fetch("/questions.by-topic/index.json", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Не вдалося завантажити теми (${response.status}).`);
        return response.json() as Promise<TopicEntry[]>;
      })
      .then((catalog) => {
        if (active) {
          setTopics(catalog);
          const saved = readStorage<unknown>(CURRENT_TEST_KEY, null);
          if (isSavedTopicTest(saved)) setInterruptedTest(saved);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          reportClientError(error instanceof Error ? error : String(error));
          showError(error instanceof Error ? error.message : "Не вдалося завантажити теми.", retryCatalogLoad);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [catalogAttempt]);

  useEffect(() => {
    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "page_view", mode: "none", topic: "all", total: 0 }),
      keepalive: true,
    }).then((response) => {
      if (!response.ok) throw new Error(`Page view analytics failed (${response.status}).`);
    }).catch((error: unknown) => console.error("Could not record page view.", error));
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load visitor personalization (${response.status}).`);
        return response.text();
      })
      .then((html) => {
        if (!active) return;
        const document = new DOMParser().parseFromString(html, "text/html");
        setVisitorThanksVisible(Boolean(document.querySelector("#visitor-thanks:not(.hidden)")));
        setBugReportThanksOpen(Boolean(document.querySelector('#bug-report-thanks-modal[data-eligible="true"]')));
      })
      .catch((error: unknown) => console.error("Could not load visitor personalization.", error));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const returningVisitor = localStorage.getItem("roadwise_visited") === "1";
    localStorage.setItem("roadwise_visited", "1");
    const introTimeout = window.setTimeout(() => {
      if (!returningVisitor && !localStorage.getItem("roadwise-tickets-intro-seen")) setTicketsIntroOpen(true);
    }, 500);
    const ratingTimeout = window.setTimeout(() => {
      if (returningVisitor && !localStorage.getItem("roadwise-rating")) setRatingOpen(true);
    }, 650);
    const promptsReadyTimeout = window.setTimeout(() => setPromptsReady(true), 800);
    return () => {
      window.clearTimeout(introTimeout);
      window.clearTimeout(ratingTimeout);
      window.clearTimeout(promptsReadyTimeout);
    };
  }, [loading]);

  const availableTopics = useMemo(
    () => topics.filter(isTopicAvailable),
    [topics],
  );
  const visibleTopics = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("uk");
    return topics.filter((topic) => topic.topic.toLocaleLowerCase("uk").includes(normalizedSearch));
  }, [topics, search]);
  const totalQuestions = availableTopics.reduce((total, topic) => total + topic.count, 0);
  const average = history.length
    ? Math.round(history.reduce((total, item) => total + item.percent, 0) / history.length)
    : null;
  const { homeAverages, streakDays, topicProgressStats, resultStats, weeklyStats, weeklyMaximum } = useStatistics(history, availableTopics, topicProgress);
  const survey = useTargetedSurvey({ loading, promptsReady, ratingOpen, ticketsIntroOpen });
  const { surveyOpen, surveySending, checkTargetedSurvey, closeTargetedSurvey } = survey;

  async function confirmRating() {
    if (!rating) return;
    localStorage.setItem("roadwise-rating", String(rating));
    setRatingStatus("Дякуємо за оцінку!");
    try {
      const response = await fetch("/api/analytics/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "site_rating", rating }),
        keepalive: true,
      });
      if (!response.ok) throw new Error(`Не вдалося зберегти оцінку (${response.status}).`);
      window.setTimeout(() => setRatingOpen(false), 700);
    } catch (error) {
      setRatingStatus(error instanceof Error ? error.message : "Не вдалося зберегти оцінку.");
    }
  }

  function closeTicketsIntro() {
    localStorage.setItem("roadwise-tickets-intro-seen", "1");
    setTicketsIntroOpen(false);
  }

  function toggleTimerVisibility() {
    const nextHidden = !timerHidden;
    setTimerHidden(nextHidden);
    localStorage.setItem("roadwise-timer-hidden", nextHidden ? "1" : "0");
  }

  function formatDuration(durationMs: number) {
    const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
    return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
  }

  function resultShareModeLabel() {
    if (selectedMode === "ticket") return `Білет ${selectedTicket}`;
    if (selectedMode === "random") return "Випадковий іспит";
    if (selectedMode === "topic") return "Тренування за темою";
    if (selectedMode === "mistakes") return "Мої помилки";
    return "Збережені питання";
  }

  async function createResultShareCard() {
    if (!result) throw new Error("Немає результату для поширення.");
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Не вдалося створити картку результату.");
    context.fillStyle = "#f4f8f7";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#17231f";
    context.fillRect(0, 0, canvas.width, 150);
    context.fillStyle = "#fff";
    context.font = "700 34px Arsenal, sans-serif";
    context.fillText("ROADWISE", 72, 94);
    context.fillStyle = "#deeff5";
    context.font = "600 20px DM Sans, sans-serif";
    context.fillText("МОЇ РЕЗУЛЬТАТИ ПДР", 870, 91);
    context.fillStyle = result.passed ? "#449e48" : "#ff805b";
    context.font = "700 150px Arsenal, sans-serif";
    context.fillText(`${Math.round(result.correct / result.total * 100)}%`, 72, 358);
    context.fillStyle = "#17231f";
    context.font = "700 34px Arsenal, sans-serif";
    context.fillText(result.passed ? "Іспит складено" : "Є до чого прагнути", 78, 422);
    context.fillStyle = "#718078";
    context.font = "500 24px DM Sans, sans-serif";
    context.fillText(`Правильних відповідей: ${result.correct} із ${result.total}`, 80, 480);
    context.fillText(resultShareModeLabel(), 80, 524);
    if (result.durationMs !== null) context.fillText(`Час: ${formatDuration(result.durationMs)}`, 80, 568);
    context.fillStyle = "#449e48";
    context.fillRect(850, 205, 270, 270);
    context.fillStyle = "#fff";
    context.textAlign = "center";
    context.font = "700 52px Arsenal, sans-serif";
    context.fillText(`${result.correct}/${result.total}`, 985, 330);
    context.font = "500 22px DM Sans, sans-serif";
    context.fillText("правильних", 985, 378);
    context.textAlign = "left";
    context.fillStyle = "#718078";
    context.font = "500 18px DM Sans, sans-serif";
    context.fillText(window.location.host, 80, 606);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Не вдалося зберегти картку результату.")), "image/png");
    });
  }

  async function shareTestResult() {
    if (!result || shareSending) return;
    setShareSending(true);
    setShareStatus("Готуємо картку…");
    const url = new URL(window.location.pathname, window.location.origin).href;
    const modeLabel = resultShareModeLabel().toLowerCase();
    const caption = `Мій результат: ${result.correct} з ${result.total} правильних у форматі «${modeLabel}» (${Math.round(result.correct / result.total * 100)}%).`;
    try {
      const blob = await createResultShareCard();
      const file = typeof File === "undefined" ? null : new File([blob], "roadwise-result.png", { type: "image/png" });
      let canShareFile = false;
      if (file && navigator.canShare) {
        try {
          canShareFile = navigator.canShare({ files: [file] });
        } catch {
          canShareFile = false;
        }
      }
      if (navigator.share) {
        await navigator.share({ title: "Мій результат Roadwise", text: caption, url, ...(canShareFile && file ? { files: [file] } : {}) });
        setShareStatus("Результатом поділилися.");
      } else {
        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = "roadwise-result.png";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
        let copied = false;
        try {
          await navigator.clipboard.writeText(`${caption} ${url}`);
          copied = true;
        } catch {
          copied = false;
        }
        setShareStatus(copied ? "Картку завантажено, текст результату скопійовано." : "Картку завантажено. Її можна додати до допису в соцмережі.");
      }
    } catch (error) {
      setShareStatus(error instanceof Error && error.name === "AbortError" ? "Поширення скасовано." : error instanceof Error ? error.message : "Не вдалося підготувати результат.");
    } finally {
      setShareSending(false);
    }
  }

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (showReportModal && !reportSending) setShowReportModal(false);
      if (confirmClearSaved) setConfirmClearSaved(false);
      if (showCategoryPicker) setShowCategoryPicker(false);
      if (examFailedPrompt) setExamFailedPrompt(false);
      if (ratingOpen) setRatingOpen(false);
      if (bugReportThanksOpen) setBugReportThanksOpen(false);
      if (ticketsIntroOpen) closeTicketsIntro();
      if (surveyOpen && !surveySending) closeTargetedSurvey();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [showReportModal, reportSending, confirmClearSaved, showCategoryPicker, examFailedPrompt, ratingOpen, bugReportThanksOpen, ticketsIntroOpen, surveyOpen, surveySending]);

  async function loadTopic(topic: TopicEntry) {
    if (!isTopicAvailable(topic)) return;
    if (hasReachedTopicTestLimit(topic, history)) {
      showError("Цю тему вже пройдено тричі сьогодні. Спробуй знову завтра.");
      return;
    }

    setLoadingTopic(true);
    clearError();
    try {
      const shuffledQuestions = await prepareTopicTest(topic);
      beginTopicTest(topic, shuffledQuestions);
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      showError(error instanceof Error ? error.message : "Не вдалося завантажити питання.", () => void loadTopic(topic));
    } finally {
      setLoadingTopic(false);
    }
  }

  async function submitQuestionReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = questions[currentIndex];
    const message = reportMessage.trim();
    if (!question || !message) return;
    setReportSending(true);
    setReportStatus("Надсилаємо…");
    try {
      const response = await fetch("/api/report-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          question: {
            id: question.id,
            topic: question.topic,
            text: question.question,
            selectedAnswer: question.userAnswer === undefined ? null : question.answers[question.userAnswer],
          },
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не вдалося надіслати повідомлення.");
      setReportStatus("Дякуємо, що повідомили! Звіт надіслано.");
      setReportMessage("");
    } catch (error) {
      setReportStatus(error instanceof Error ? error.message : "Не вдалося надіслати повідомлення.");
    } finally {
      setReportSending(false);
    }
  }

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = feedbackMessage.trim();
    if (!message) return;
    setFeedbackSending(true);
    setFeedbackStatus("Надсилаємо…");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, contact: feedbackContact.trim() }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не вдалося надіслати повідомлення.");
      setFeedbackMessage("");
      setFeedbackContact("");
      setFeedbackStatus("Дякуємо! Повідомлення надіслано.");
    } catch (error) {
      setFeedbackStatus(error instanceof Error ? error.message : "Не вдалося надіслати повідомлення.");
    } finally {
      setFeedbackSending(false);
    }
  }

  function requestTopic(topic: TopicEntry) {
    if (interruptedTest) {
      setPendingTopic(topic);
      setPendingMode(null);
      return;
    }
    void loadTopic(topic);
  }

  function requestMode(mode: "random" | "mistakes") {
    if (interruptedTest) {
      setPendingTopic(null);
      setPendingMode(mode);
      setPendingTicket(null);
      return;
    }
    void startMode(mode);
  }

  async function startMode(mode: "random" | "mistakes", category?: RandomCategory) {
    if (mode === "random" && !category) {
      const savedCategory = localStorage.getItem("roadwise-random-category");
      if (savedCategory && Object.hasOwn(RANDOM_TEST_CATEGORIES, savedCategory)) {
        category = savedCategory as RandomCategory;
      } else {
        setCategoryChoice("");
        setRememberCategory(false);
        setShowCategoryPicker(true);
        return;
      }
    }

    setLoadingTopic(true);
    clearError();
    try {
      let testQuestions: Question[];
      if (mode === "random") {
        const response = await fetch(`/api/questions/random?count=20&category=${encodeURIComponent(category!)}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(payload?.error || `Не вдалося завантажити випадкові питання (${response.status}).`);
        }
        const payload = (await response.json()) as { questions?: Question[] };
        if (!Array.isArray(payload.questions)) throw new Error("Сервер повернув питання в невідомому форматі.");
        testQuestions = payload.questions;
      } else {
        if (errors.length === 0) {
          showError("Поки немає помилок для повторення. Спершу пройди тест за темою.");
          return;
        }
        testQuestions = shuffle(await loadMistakeQuestions(availableTopics)).slice(0, 20);
      }

      if (testQuestions.length === 0) {
        showError(mode === "mistakes" ? "Помилки більше не знайдено. Чудова робота!" : "Сервер не повернув питань для цього іспиту.");
        return;
      }

      const startedAt = mode === "random" ? Date.now() : null;
      beginTest(mode, testQuestions, { category, startedAt });
      if (mode === "random" && rememberCategory && category) {
        localStorage.setItem("roadwise-random-category", category);
      }
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      showError(error instanceof Error ? error.message : "Не вдалося завантажити питання.", () => void startMode(mode, category));
    } finally {
      setLoadingTopic(false);
    }
  }

  function startPendingTest() {
    const nextTopic = pendingTopic;
    const nextTicket = pendingTicket;
    const nextMode = pendingMode;
    localStorage.removeItem(CURRENT_TEST_KEY);
    setInterruptedTest(null);
    if (nextTopic) void loadTopic(nextTopic);
    else if (nextTicket !== null) void startTicket(nextTicket);
    else if (nextMode === "saved") beginTest("saved", shuffle(savedQuestions));
    else if (nextMode === "random" || nextMode === "mistakes") void startMode(nextMode);
  }

  async function openTickets() {
    setView("tickets");
    if (tickets) return;
    setLoadingTopic(true);
    clearError();
    try {
      await loadTickets(availableTopics);
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      showError(error instanceof Error ? error.message : "Не вдалося завантажити білети.", () => void openTickets());
    } finally {
      setLoadingTopic(false);
    }
  }

  async function openErrors() {
    setView("errors");
    if (!errors.length) {
      clearErrorQuestions();
      return;
    }
    setLoadingTopic(true);
    clearError();
    try {
      await loadErrorQuestions(availableTopics);
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      showError(error instanceof Error ? error.message : "Не вдалося завантажити питання для повторення.", () => void openErrors());
    } finally {
      setLoadingTopic(false);
    }
  }

  function requestTicket(ticketNumber: number) {
    if (interruptedTest) {
      setPendingTopic(null);
      setPendingMode(null);
      setPendingTicket(ticketNumber);
      return;
    }
    void startTicket(ticketNumber);
  }

  async function startTicket(ticketNumber: number) {
    setLoadingTopic(true);
    clearError();
    try {
      const ticketList = await loadTickets(availableTopics);
      const ticketQuestions = ticketList[ticketNumber - 1];
      if (!ticketQuestions?.length) throw new Error("Цей білет не знайдено.");
      beginTest("ticket", ticketQuestions, { ticket: ticketNumber, startedAt: Date.now() });
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      showError(error instanceof Error ? error.message : "Не вдалося завантажити білет.", () => void startTicket(ticketNumber));
    } finally {
      setLoadingTopic(false);
    }
  }

  function requestSavedTest() {
    if (!savedQuestions.length) {
      setView("saved");
      return;
    }
    if (interruptedTest) {
      setPendingTopic(null);
      setPendingMode("saved");
      setPendingTicket(null);
      return;
    }
    beginTest("saved", shuffle(savedQuestions));
  }

  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      reportClientError(event.error instanceof Error ? event.error : new Error(event.message));
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      reportClientError(event.reason instanceof Error ? event.reason : String(event.reason ?? "Unhandled promise rejection"));
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return (
    <div className="client-app">
      <header className="client-header">
        <button className="client-brand" type="button" onClick={() => setView("home")} aria-label="Roadwise — головна">
          <img src="/images/logo-wide.svg" alt="Roadwise" />
        </button>
        <nav className="client-nav" aria-label="Основна навігація">
          <button className={view === "home" ? "is-active" : ""} type="button" onClick={() => setView("home")}>
            Головна
          </button>
          <button
            className={view === "topics" ? "is-active" : ""}
            type="button"
            onClick={() => setView("topics")}
          >
            Теми
          </button>
          <button className={view === "tickets" ? "is-active" : ""} type="button" onClick={() => void openTickets()}>
            Білети
          </button>
          <button className={view === "saved" ? "is-active" : ""} type="button" onClick={() => setView("saved")}>
            Збережені{savedQuestions.length > 0 && <span className="client-nav-badge">{savedQuestions.length}</span>}
          </button>
          <button className={view === "errors" ? "is-active" : ""} type="button" onClick={() => void openErrors()}>
            Помилки{errors.length > 0 && <span className="client-nav-badge">{errors.length}</span>}
          </button>
          <button className={view === "results" ? "is-active" : ""} type="button" onClick={() => setView("results")}>
            Результати
          </button>
          <button className={view === "settings" ? "is-active" : ""} type="button" onClick={() => setView("settings")}>
            Налаштування
          </button>
          <button className={view === "feedback" ? "is-active" : ""} type="button" onClick={() => setView("feedback")}>
            Зв’язок
          </button>
        </nav>
      </header>

      <main className="client-main">
        {errorMessage && <ErrorNotice message={errorMessage} retry={errorRetry} loading={loading || loadingTopic} onClose={clearError} />}
        {visitorThanksVisible && <VisitorThanksNotice onReaction={reportVisitorThanksReaction} />}

        {view === "home" && (
          <HomePage {...{
            setView, interruptedTest, resumeInterruptedTest, history, average, homeAverages, loading,
            totalQuestions, availableTopics, streakDays, topicProgressStats, requestMode, errors,
            savedQuestions, openTickets, requestTopic,
          }} />
        )}

        {view === "topics" && <TopicsPage {...{ setView, search, setSearch, loading, visibleTopics, topicProgress, lastOpenedTopic, loadingTopic, requestTopic }} />}

        {view === "tickets" && (
          <TicketsPage
            tickets={tickets}
            ticketProgress={ticketProgress}
            loading={loadingTopic}
            onHome={() => setView("home")}
            onLoad={() => void openTickets()}
            onSelect={requestTicket}
          />
        )}

        {view === "saved" && <SavedPage {...{ setView, savedQuestions, requestSavedTest, setConfirmClearSaved, expandedSavedId, setExpandedSavedId, removeSavedQuestion }} />}

        {view === "results" && <StatisticsPage {...{ setView, history, requestMode, resultStats, errors, weeklyStats, weeklyMaximum }} />}

        {view === "errors" && (
          <ErrorsPage
            onHome={() => setView("home")}
            onStart={() => requestMode("mistakes")}
            errorsCount={errors.length}
            loading={loadingTopic}
            questions={errorQuestions}
          />
        )}

        {view === "settings" && <SettingsPage {...{ setView, answerMode, changeAnswerMode }} />}

        {view === "feedback" && (
          <FeedbackPage {...{
            setView, submitFeedback, feedbackMessage, setFeedbackMessage, feedbackContact,
            setFeedbackContact, feedbackSending, feedbackStatus,
          }} />
        )}

        {view === "quiz" && currentQuestion && (selectedMode !== "topic" || selectedTopic) && (
          <QuizPage
            {...{
              selectedMode, returnToTopics, returnToCurrentList, modeLabel, timerStartedAt, timerHidden,
              toggleTimerVisibility, formatDuration, timerNow, answeredCount, questions, incorrectCount,
              currentIndex, goToQuestion, currentQuestion, savedQuestions, toggleSavedQuestion,
              answerQuestion, showCorrectAnswer, answerMode, recordAnswer, nextQuestion,
            }}
            onReport={() => { setReportMessage(""); setReportStatus(""); setShowReportModal(true); }}
          />
        )}

        {view === "result" && result && (
          <ResultPage {...{
            result, selectedMode, missedQuestions, selectedTopic, requestTopic, returnToTopics, requestMode,
            selectedTicket, requestTicket, errors, savedQuestions, requestSavedTest, openTickets, setView,
            shareSending, shareTestResult, shareStatus,
          }} />
        )}
      </main>
      {loadingTopic && <LoadingNotice />}
      {(pendingTopic || pendingTicket !== null) && interruptedTest && (
        <ResumeTestModal
          test={interruptedTest}
          forMode={false}
          onResume={resumeInterruptedTest}
          onStartNew={startPendingTest}
          onCancel={() => { setPendingTopic(null); setPendingTicket(null); }}
        />
      )}
      {pendingMode && interruptedTest && pendingTopic === null && pendingTicket === null && (
        <ResumeTestModal
          test={interruptedTest}
          forMode
          onResume={resumeInterruptedTest}
          onStartNew={startPendingTest}
          onCancel={() => setPendingMode(null)}
        />
      )}
      {showCategoryPicker && (
        <CategoryPickerModal
          category={categoryChoice}
          remember={rememberCategory}
          onCategoryChange={setCategoryChoice}
          onRememberChange={setRememberCategory}
          onStart={() => {
            if (!categoryChoice) return;
            const category = categoryChoice;
            setShowCategoryPicker(false);
            void startMode("random", category);
          }}
          onCancel={() => setShowCategoryPicker(false)}
        />
      )}
      {examFailedPrompt && selectedMode === "random" && (
        <ExamFailedModal incorrectCount={incorrectCount} onContinue={() => setExamFailedPrompt(false)} />
      )}
      {showReportModal && currentQuestion && (
        <ReportQuestionModal
          question={currentQuestion}
          message={reportMessage}
          status={reportStatus}
          sending={reportSending}
          onMessageChange={setReportMessage}
          onSubmit={(event) => void submitQuestionReport(event)}
          onClose={() => setShowReportModal(false)}
        />
      )}
      {ticketsIntroOpen && (
        <TicketsIntroModal onTry={() => { closeTicketsIntro(); void openTickets(); }} onClose={closeTicketsIntro} />
      )}
      {ratingOpen && (
        <RatingModal
          rating={rating}
          status={ratingStatus}
          onRatingChange={(value) => { setRating(value); setRatingStatus(""); }}
          onConfirm={() => void confirmRating()}
          onClose={() => setRatingOpen(false)}
        />
      )}
      <TargetedSurveyModal survey={survey} />
      {confirmClearSaved && (
        <ClearSavedModal count={savedQuestions.length} onClear={clearSavedQuestions} onCancel={() => setConfirmClearSaved(false)} />
      )}
      {bugReportThanksOpen && (
        <BugReportThanksModal onClose={() => setBugReportThanksOpen(false)} />
      )}
    </div>
  );
}

export default App;
