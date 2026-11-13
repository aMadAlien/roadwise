import { useEffect, useMemo, useState, type FormEvent } from "react";
import { RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import { useReviewQuestions } from "./useReviewQuestions";
import { useStatistics } from "./useStatistics";
import { useTargetedSurvey } from "./useTargetedSurvey";
import { useTickets } from "./useTickets";
import { useTopicTests } from "./useTopicTests";
import { useQuiz } from "./useQuiz";
import { isSavedTopicTest, isTopicAvailable, shuffle } from "../quiz";
import { reportClientError } from "../services/clientError";
import { sendFeedback, sendQuestionReport } from "../services/feedback";
import { loadRandomQuestions } from "../services/randomQuestions";
import { shareResult } from "../services/shareResult";
import { hasReachedTopicTestLimit } from "../services/topicTests";
import { CURRENT_TEST_KEY, readStorage } from "../storage";
import type { Question, RandomCategory, TopicEntry, View } from "../types";

export function useAppState() {
  const [view, setView] = useState<View>("home");
  const [topics, setTopics] = useState<TopicEntry[]>([]);
  const review = useReviewQuestions();
  const {
    errors, savedQuestions,
    confirmClearSaved, setConfirmClearSaved, loadMistakeQuestions, loadErrorQuestions, clearErrorQuestions,
  } = review;
  const { tickets, ticketProgress, loadTickets, recordTicketProgress } = useTickets();
  const topicTests = useTopicTests();
  const { topicProgress, prepareTopicTest } = topicTests;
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

  const quiz = useQuiz({
    view, setView, topics, review, topicTests, recordTicketProgress, showError, clearError,
    checkTargetedSurvey: () => checkTargetedSurvey(),
  });
  const {
    history, selectedTicket, selectedMode, questions, currentIndex, result,
    interruptedTest, setInterruptedTest, pendingTopic, setPendingTopic, pendingMode, setPendingMode,
    pendingTicket, setPendingTicket, examFailedPrompt, setExamFailedPrompt, beginTopicTest, beginTest,
  } = quiz;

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

  async function shareTestResult() {
    if (!result || shareSending) return;
    setShareSending(true);
    setShareStatus("Готуємо картку…");
    try {
      setShareStatus(await shareResult(result, selectedMode, selectedTicket));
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
      await sendQuestionReport(message, question);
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
      await sendFeedback(message, feedbackContact.trim());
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
        if (!category) throw new Error("Не вибрано категорію для випадкового іспиту.");
        testQuestions = await loadRandomQuestions(category);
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

  return {
    view, setView, topics, review, quiz, survey, topicTests, tickets, ticketProgress,
    loading, loadingTopic, errorMessage, errorRetry, showError, clearError, visitorThanksVisible, reportVisitorThanksReaction,
    search, setSearch, visibleTopics, availableTopics, totalQuestions, average,
    homeAverages, streakDays, topicProgressStats, resultStats, weeklyStats, weeklyMaximum,
    requestMode, requestTopic, requestTicket, requestSavedTest, openTickets, openErrors,
    timerHidden, toggleTimerVisibility, shareStatus, shareSending, shareTestResult,
    feedbackMessage, setFeedbackMessage, feedbackContact, setFeedbackContact, feedbackStatus, feedbackSending, submitFeedback,
    showReportModal, setShowReportModal, reportMessage, setReportMessage, reportStatus, setReportStatus, reportSending, submitQuestionReport,
    showCategoryPicker, setShowCategoryPicker, categoryChoice, setCategoryChoice, rememberCategory, setRememberCategory, startMode, startPendingTest,
    ticketsIntroOpen, closeTicketsIntro, ratingOpen, setRatingOpen, rating, setRating, ratingStatus, setRatingStatus, confirmRating,
    bugReportThanksOpen, setBugReportThanksOpen,
  };
}
