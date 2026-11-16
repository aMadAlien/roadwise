import { useState, type Dispatch, type SetStateAction } from "react";
import { RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import { hasReachedTopicTestLimit } from "../services/topicTests";
import { isTopicAvailable, shuffle } from "../quiz";
import { reportClientError } from "../services/clientError";
import { loadRandomQuestions } from "../services/randomQuestions";
import { CURRENT_TEST_KEY } from "../storage";
import type { Question, RandomCategory, TopicEntry, View } from "../types";
import type { useQuiz } from "./useQuiz";
import type { useReviewQuestions } from "./useReviewQuestions";
import type { useTickets } from "./useTickets";
import type { useTopicTests } from "./useTopicTests";

interface Options {
  setView: Dispatch<SetStateAction<View>>;
  availableTopics: TopicEntry[];
  quiz: ReturnType<typeof useQuiz>;
  review: ReturnType<typeof useReviewQuestions>;
  tickets: ReturnType<typeof useTickets>;
  topicTests: ReturnType<typeof useTopicTests>;
  showError: (message: string, retry?: () => void) => void;
  clearError: () => void;
  setShowCategoryPicker: Dispatch<SetStateAction<boolean>>;
  setCategoryChoice: Dispatch<SetStateAction<RandomCategory | "">>;
  setRememberCategory: Dispatch<SetStateAction<boolean>>;
  rememberCategory: boolean;
}

export function useTestActions({
  setView, availableTopics, quiz, review, tickets, topicTests, showError, clearError,
  setShowCategoryPicker, setCategoryChoice, setRememberCategory, rememberCategory,
}: Options) {
  const [loadingTopic, setLoadingTopic] = useState(false);
  const { errors, savedQuestions, loadMistakeQuestions, loadErrorQuestions, clearErrorQuestions } = review;
  const { tickets: ticketList, loadTickets } = tickets;
  const { prepareTopicTest } = topicTests;
  const {
    history, interruptedTest, pendingTopic, setPendingTopic, pendingMode, setPendingMode,
    pendingTicket, setPendingTicket, beginTopicTest, beginTest,
  } = quiz;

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

  function requestTopic(topic: TopicEntry) {
    if (interruptedTest) {
      setPendingTopic(topic);
      setPendingMode(null);
      return;
    }
    void loadTopic(topic);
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

  function requestMode(mode: "random" | "mistakes") {
    if (interruptedTest) {
      setPendingTopic(null);
      setPendingMode(mode);
      setPendingTicket(null);
      return;
    }
    void startMode(mode);
  }

  function startPendingTest() {
    const nextTopic = pendingTopic;
    const nextTicket = pendingTicket;
    const nextMode = pendingMode;
    localStorage.removeItem(CURRENT_TEST_KEY);
    quiz.setInterruptedTest(null);
    if (nextTopic) void loadTopic(nextTopic);
    else if (nextTicket !== null) void startTicket(nextTicket);
    else if (nextMode === "saved") beginTest("saved", shuffle(savedQuestions));
    else if (nextMode === "random" || nextMode === "mistakes") void startMode(nextMode);
  }

  async function openTickets() {
    setView("tickets");
    if (ticketList) return;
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
      const loadedTickets = await loadTickets(availableTopics);
      const ticketQuestions = loadedTickets[ticketNumber - 1];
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

  return {
    loadingTopic, requestTopic, requestMode, requestTicket, requestSavedTest,
    openTickets, openErrors, startMode, startPendingTest,
  };
}
