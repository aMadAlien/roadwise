import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { INSTRUCTOR_MODE_CONFIG } from "../../../available-topics.js";
import { migrateLegacyTopicTest, readCompletedTopicTests, readTopicTests, removeCompletedTopicTest, removeTopicTest, saveCompletedTopicTest, saveTopicTest } from "../../../topic-test-storage.js";
import { EXAM_PASS_PERCENT } from "../quiz";
import { ANSWER_MODE_KEY, CURRENT_TEST_KEY, HISTORY_KEY, getAnswerMode, readStorage, removeStorage, writeRawStorage, writeStorage } from "../storage";
import type { AnswerMode, CompletedTopicTest, HistoryEntry, Question, SavedTopicTest, TestMode, TestResult, TopicEntry, TicketCategory, TicketProgress, View } from "../types";
import { useQuizTimer } from "./useQuizTimer";
import type { useReviewQuestions } from "./useReviewQuestions";
import type { useTopicTests } from "./useTopicTests";

interface QuizOptions {
  view: View;
  setView: Dispatch<SetStateAction<View>>;
  topics: TopicEntry[];
  review: ReturnType<typeof useReviewQuestions>;
  topicTests: ReturnType<typeof useTopicTests>;
  recordTicketProgress: (category: TicketCategory, ticketNumber: number, progress: TicketProgress) => void;
  showError: (message: string) => void;
  clearError: () => void;
  checkTargetedSurvey: () => Promise<void>;
  recordLeaderboardScore: (
    mode: "topic" | "random" | "ticket" | "saved",
    total: number,
    correct: number,
    details: { topic: string | null; category: TicketCategory | null; ticket: number | null },
  ) => void;
}

export function useQuiz({
  view, setView, topics, review, topicTests, recordTicketProgress, showError, clearError, checkTargetedSurvey, recordLeaderboardScore,
}: QuizOptions) {
  const [history, setHistory] = useState<HistoryEntry[]>(() => readStorage(HISTORY_KEY, []));
  const finishedRef = useRef(false);
  const [selectedTopic, setSelectedTopic] = useState<TopicEntry | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [selectedMode, setSelectedMode] = useState<TestMode>("topic");
  const [selectedCategory, setSelectedCategory] = useState<TicketCategory | null>(null);
  const [selectedInstructorMode, setSelectedInstructorMode] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [result, setResult] = useState<TestResult | null>(null);
  const [reviewingCompletedTopic, setReviewingCompletedTopic] = useState(false);
  const [completedTopicTests, setCompletedTopicTests] = useState(readCompletedTopicTests);
  const [answerMode, setAnswerMode] = useState(getAnswerMode);
  const [interruptedTest, setInterruptedTest] = useState<SavedTopicTest | null>(null);
  const [pendingTopic, setPendingTopic] = useState<TopicEntry | null>(null);
  const [pendingMode, setPendingMode] = useState<Exclude<TestMode, "topic"> | null>(null);
  const [pendingTicket, setPendingTicket] = useState<number | null>(null);
  const [pendingTicketCategory, setPendingTicketCategory] = useState<TicketCategory | null>(null);
  const [examFailedPrompt, setExamFailedPrompt] = useState(false);
  const [examFailed, setExamFailed] = useState(false);
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [leaveDestination, setLeaveDestination] = useState<"home" | "list" | null>(null);
  const [savedTopicTests, setSavedTopicTests] = useState(() => {
    migrateLegacyTopicTest();
    return readTopicTests();
  });

  function persistTest(test: SavedTopicTest) {
    if (test.mode === "topic") {
      saveTopicTest(test);
      setSavedTopicTests(readTopicTests());
    }
    writeStorage(CURRENT_TEST_KEY, test);
  }

  const currentQuestion = questions[currentIndex];
  const missedQuestions = useMemo(
    () => questions.filter((question) => question.userAnswer !== question.correctAnswer),
    [questions],
  );
  const incorrectCount = questions.filter(
    (question) => question.userAnswer !== undefined && question.userAnswer !== question.correctAnswer,
  ).length;

  const timer = useQuizTimer(timerStartedAt, ["random", "ticket"].includes(selectedMode) && view === "quiz");

  useEffect(() => {
    if (
      !selectedInstructorMode ||
      view !== "quiz" ||
      timerStartedAt === null ||
      timer.now - timerStartedAt < INSTRUCTOR_MODE_CONFIG.durationMs
    ) return;
    finishTest();
  }, [selectedInstructorMode, timer.now, timerStartedAt, view]);

  function beginTopicTest(topic: TopicEntry, shuffledQuestions: Question[]) {
    finishedRef.current = false;
    setReviewingCompletedTopic(false);
    setSelectedTopic(topic);
    setSelectedTicket(null);
    setSelectedMode("topic");
    setSelectedCategory(null);
    setSelectedInstructorMode(false);
    setQuestions(shuffledQuestions);
    setCurrentIndex(0);
    setResult(null);
    setView("quiz");
    setTimerStartedAt(null);
    setInterruptedTest(null);
    setPendingMode(null);
    setPendingTopic(null);
    persistTest({
      mode: "topic",
      topic: topic.topic,
      currentIndex: 0,
      questions: shuffledQuestions,
    });
  }

  function beginTest(
    mode: TestMode,
    testQuestions: Question[],
    options: { topic?: TopicEntry; ticket?: number; category?: TicketCategory; instructorMode?: boolean; startedAt?: number | null } = {},
  ) {
    finishedRef.current = false;
    setReviewingCompletedTopic(false);
    const sanitizedQuestions = testQuestions.map(
      ({ userAnswer: _answer, pendingAnswer: _pending, showCorrectAnswer: _shown, ...question }) => question,
    );
    setSelectedTopic(options.topic ?? null);
    setSelectedTicket(options.ticket ?? null);
    setSelectedMode(mode);
    setSelectedCategory(mode === "random" || mode === "ticket" ? options.category ?? null : null);
    const isInstructorTest = options.instructorMode === true || options.category === "instructor";
    setSelectedInstructorMode(isInstructorTest);
    setQuestions(sanitizedQuestions);
    setCurrentIndex(0);
    setResult(null);
    setView("quiz");
    const startedAt = options.startedAt ?? (mode === "ticket" ? Date.now() : null);
    setTimerStartedAt(startedAt);
    setExamFailedPrompt(false);
    setExamFailed(false);
    setInterruptedTest(null);
    setPendingMode(null);
    setPendingTopic(null);
    setPendingTicket(null);
    setPendingTicketCategory(null);
    writeStorage(CURRENT_TEST_KEY, {
      mode,
      topic: options.topic?.topic ?? null,
      ticket: options.ticket,
      category: mode === "random" || mode === "ticket" ? options.category : undefined,
      instructorMode: isInstructorTest,
      startedAt: startedAt ?? undefined,
      currentIndex: 0,
      questions: sanitizedQuestions,
    });
    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "test_started", mode, topic: options.topic?.topic ?? "all", total: sanitizedQuestions.length }),
      keepalive: true,
    }).then((response) => {
      if (!response.ok) throw new Error(`Не вдалося записати початок тесту (${response.status}).`);
    }).catch((error: unknown) => console.error("Could not record started test.", error));
  }

  function resumeSavedTest(test: SavedTopicTest) {
    setReviewingCompletedTopic(false);
    const topic = test.mode === "topic"
      ? topics.find((entry) => entry.topic === test.topic)
      : null;
    if (test.mode === "topic" && !topic) {
      showError("Не вдалося знайти тему для незавершеного тесту. Спробуй почати її заново.");
      return;
    }
    finishedRef.current = false;
    setSelectedTopic(topic ?? null);
    setSelectedTicket(test.mode === "ticket" ? test.ticket ?? null : null);
    setSelectedMode(test.mode);
    setSelectedCategory(test.category ?? null);
    setSelectedInstructorMode(test.instructorMode === true || test.category === "instructor");
    setQuestions(test.questions);
    setCurrentIndex(Math.max(0, Math.min(test.currentIndex, test.questions.length - 1)));
    setResult(null);
    setView("quiz");
    setTimerStartedAt(["random", "ticket"].includes(test.mode) ? test.startedAt ?? Date.now() : null);
    setExamFailed(test.mode === "random" && test.questions.some(
      (question) => question.userAnswer !== undefined && question.userAnswer !== question.correctAnswer,
    ));
    setPendingTopic(null);
    setPendingMode(null);
    setPendingTicket(null);
    setPendingTicketCategory(null);
    persistTest(test);
    setInterruptedTest(null);
  }

  function resumeInterruptedTest() {
    if (interruptedTest) resumeSavedTest(interruptedTest);
  }

  function reviewCompletedTopic(topic: TopicEntry, test: CompletedTopicTest) {
    setSelectedTopic(topic);
    setSelectedMode("topic");
    setQuestions(test.questions);
    setResult(test.result);
    setReviewingCompletedTopic(true);
    setView("result");
  }

  function resetTopicTest(topic: TopicEntry) {
    const current = readStorage<unknown>(CURRENT_TEST_KEY, null);
    removeTopicTest(topic.topic);
    if (current && typeof current === "object" && "mode" in current && "topic" in current &&
        current.mode === "topic" && current.topic === topic.topic) {
      removeStorage(CURRENT_TEST_KEY);
    }
    const remaining = readTopicTests();
    removeCompletedTopicTest(topic.topic);
    setCompletedTopicTests(readCompletedTopicTests());
    setSavedTopicTests(remaining);
    setInterruptedTest((test) =>
      test?.mode === "topic" && test.topic === topic.topic ? remaining.at(-1) ?? null : test,
    );
    topicTests.clearTopicProgress(topic);
  }

  function changeAnswerMode(mode: AnswerMode) {
    setAnswerMode(mode);
    writeRawStorage(ANSWER_MODE_KEY, mode);
    setQuestions((current) =>
      current.map((question) => {
        const { pendingAnswer: _pendingAnswer, ...rest } = question;
        return rest;
      }),
    );
  }

  function answerQuestion(answerIndex: number) {
    if (!currentQuestion || currentQuestion.userAnswer !== undefined) return;
    if (answerMode === "check") {
      setQuestions((current) =>
        current.map((question, index) =>
          index === currentIndex ? { ...question, pendingAnswer: answerIndex } : question,
        ),
      );
      return;
    }
    recordAnswer(answerIndex);
  }

  function recordAnswer(answerIndex: number) {
    if (
      selectedMode === "random" &&
      !examFailed &&
      answerIndex !== currentQuestion?.correctAnswer &&
      (questions.length - incorrectCount - 1) / questions.length < EXAM_PASS_PERCENT / 100
    ) {
      setExamFailed(true);
      setExamFailedPrompt(true);
    }
    const updated = questions.map((question, index) =>
      index === currentIndex
        ? { ...question, userAnswer: answerIndex, pendingAnswer: undefined, showCorrectAnswer: false }
        : question,
    );
    setQuestions(updated);
    if (selectedMode === "topic" && selectedTopic) topicTests.markTopicAnswered(selectedTopic);
    persistTest({
      mode: selectedMode,
      topic: selectedTopic?.topic ?? null,
      ticket: selectedTicket ?? undefined,
      category: selectedCategory ?? undefined,
      instructorMode: selectedInstructorMode,
      startedAt: timerStartedAt ?? undefined,
      currentIndex,
      questions: updated,
    });
  }

  function goToQuestion(index: number) {
    setCurrentIndex(index);
    persistTest({
      mode: selectedMode,
      topic: selectedTopic?.topic ?? null,
      ticket: selectedTicket ?? undefined,
      category: selectedCategory ?? undefined,
      instructorMode: selectedInstructorMode,
      startedAt: timerStartedAt ?? undefined,
      currentIndex: index,
      questions,
    });
  }

  function showCorrectAnswer() {
    setQuestions((current) =>
      current.map((question, index) =>
        index === currentIndex ? { ...question, showCorrectAnswer: true } : question,
      ),
    );
  }

  function nextQuestion() {
    if (!currentQuestion || currentQuestion.userAnswer === undefined) return;
    if (currentIndex < questions.length - 1) {
      goToQuestion(currentIndex + 1);
      return;
    }
    finishTest();
  }

  function previousQuestion() {
    if (currentIndex > 0) goToQuestion(currentIndex - 1);
  }

  function finishTest() {
    if (finishedRef.current || !questions.length) return;
    finishedRef.current = true;
    const correct = questions.filter((question) => question.userAnswer === question.correctAnswer).length;
    const wrongQuestions = questions.filter((question) => question.userAnswer !== question.correctAnswer);
    const percent = Math.round((correct / questions.length) * 100);
    const passed = percent >= EXAM_PASS_PERCENT;
    const nextErrors = review.getUpdatedErrors(questions);
    const entry: HistoryEntry = {
      percent,
      correct,
      total: questions.length,
      passed,
      mode: selectedMode,
      topic: selectedTopic?.topic ?? null,
      durationMs: ["random", "ticket"].includes(selectedMode) && timerStartedAt !== null ? Date.now() - timerStartedAt : null,
      date: new Date().toISOString(),
    };
    const nextHistory = [...history, entry];
    const completedAt = entry.date;
    const nextProgress = topicTests.getCompletedTopicProgress(
      selectedMode === "topic" ? selectedTopic : null,
      wrongQuestions.length,
      percent,
      completedAt,
    );
    if (selectedMode === "topic" && selectedTopic) {
      saveCompletedTopicTest({
        topic: selectedTopic.topic,
        questions,
        result: { correct, total: questions.length, passed, durationMs: null },
      });
      setCompletedTopicTests(readCompletedTopicTests());
    }
    review.setErrors(nextErrors);
    setHistory(nextHistory);
    topicTests.setTopicProgress(nextProgress);
    if (selectedMode === "ticket" && selectedTicket !== null && selectedCategory !== null) {
      recordTicketProgress(selectedCategory, selectedTicket, {
        correct,
        mistakes: wrongQuestions.length,
        passed,
        completedAt,
      });
    }
    setResult({ correct, total: questions.length, passed, durationMs: entry.durationMs });
    setView("result");
    setTimerStartedAt(null);
    setLeaveDestination(null);
    setExamFailedPrompt(false);
    setExamFailed(false);
    review.persistErrors(nextErrors);
    writeStorage(HISTORY_KEY, nextHistory);
    topicTests.persistTopicProgress(nextProgress);
    removeStorage(CURRENT_TEST_KEY);
    if (selectedMode === "topic" && selectedTopic) {
      removeTopicTest(selectedTopic.topic);
      setSavedTopicTests(readTopicTests());
    }
    setInterruptedTest(readTopicTests().at(-1) ?? null);
    if (selectedMode === "topic" || selectedMode === "random" || selectedMode === "ticket" || selectedMode === "saved") {
      recordLeaderboardScore(selectedMode, questions.length, correct, {
        topic: selectedTopic?.topic ?? null,
        category: selectedCategory,
        ticket: selectedTicket,
      });
    }
    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "test_completed",
        mode: selectedMode,
        topic: selectedTopic?.topic ?? "all",
        category: selectedCategory,
        ticket: selectedTicket,
        total: questions.length,
        correct,
      }),
      keepalive: true,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Не вдалося записати завершення тесту (${response.status}).`);
        return checkTargetedSurvey();
      })
      .catch((error: unknown) => console.error("Could not record completed test.", error));
  }

  function returnToTopics() {
    if (view === "quiz" && selectedMode === "topic" && selectedTopic) {
      const saved = readTopicTests().find((test) => test.topic === selectedTopic.topic);
      if (saved) setInterruptedTest(saved);
    }
    setView("topics");
    setResult(null);
    setQuestions([]);
    setSelectedTopic(null);
    clearError();
  }

  function returnToCurrentList() {
    if (view === "quiz" && timerStartedAt !== null && ["random", "ticket"].includes(selectedMode)) {
      requestLeaveTest("list");
      return;
    }
    setView(selectedMode === "ticket" ? "tickets" : selectedMode === "saved" ? "saved" : selectedMode === "mistakes" ? "errors" : "home");
    setResult(null);
    setQuestions([]);
    setSelectedTicket(null);
    clearError();
  }

  function leaveToHome() {
    if (timerStartedAt !== null && ["random", "ticket"].includes(selectedMode)) {
      requestLeaveTest("home");
      return;
    }
    const savedTest: SavedTopicTest = {
      mode: selectedMode,
      topic: selectedTopic?.topic ?? null,
      currentIndex,
      questions,
      category: selectedCategory ?? undefined,
      instructorMode: selectedInstructorMode,
      startedAt: timerStartedAt ?? undefined,
      ticket: selectedTicket ?? undefined,
    };
    persistTest(savedTest);
    setInterruptedTest(savedTest);
    setView("home");
  }

  function requestLeaveTest(destination: "home" | "list") {
    if (questions.some((question) => question.userAnswer !== undefined)) setLeaveDestination(destination);
    else discardTest(destination);
  }

  function discardTest(destination: "home" | "list") {
    const nextErrors = [...review.errors];
    questions.forEach((question) => {
      if (question.userAnswer !== undefined && question.userAnswer !== question.correctAnswer && !nextErrors.includes(question.id)) {
        nextErrors.push(question.id);
      }
    });
    review.setErrors(nextErrors);
    review.persistErrors(nextErrors);
    removeStorage(CURRENT_TEST_KEY);
    setInterruptedTest(readTopicTests().at(-1) ?? null);
    setTimerStartedAt(null);
    setQuestions([]);
    setCurrentIndex(0);
    setResult(null);
    setExamFailedPrompt(false);
    setExamFailed(false);
    setLeaveDestination(null);
    setView(destination === "list" && selectedMode === "ticket" ? "tickets" : "home");
    clearError();
  }

  function confirmLeaveTest() {
    if (leaveDestination) discardTest(leaveDestination);
  }

  useEffect(() => {
    const question = questions[currentIndex];
    if (
      leaveDestination !== null ||
      answerMode !== "auto-correct" ||
      question?.userAnswer === undefined ||
      question.userAnswer !== question.correctAnswer
    ) {
      return;
    }

    const timeout = window.setTimeout(() => {
      if (currentIndex === questions.length - 1) {
        finishTest();
        return;
      }
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      persistTest({
        mode: selectedMode,
        topic: selectedTopic?.topic ?? null,
        ticket: selectedTicket ?? undefined,
        category: selectedCategory ?? undefined,
        instructorMode: selectedInstructorMode,
        startedAt: timerStartedAt ?? undefined,
        currentIndex: nextIndex,
        questions,
      });
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [answerMode, currentIndex, leaveDestination, questions, selectedCategory, selectedInstructorMode, selectedMode, selectedTopic, timerStartedAt]);

  return {
    history, selectedTopic, selectedTicket, selectedMode, selectedCategory, selectedInstructorMode, questions, currentIndex, result, answerMode, savedTopicTests, completedTopicTests, reviewingCompletedTopic,
    interruptedTest, setInterruptedTest, pendingTopic, setPendingTopic, pendingMode, setPendingMode,
    pendingTicket, setPendingTicket, pendingTicketCategory, setPendingTicketCategory,
    examFailedPrompt, setExamFailedPrompt, timerStartedAt, timer, leaveDestination, setLeaveDestination, confirmLeaveTest,
    currentQuestion, missedQuestions, incorrectCount,
    beginTopicTest, beginTest, resumeSavedTest, resumeInterruptedTest, reviewCompletedTopic, resetTopicTest, changeAnswerMode, answerQuestion, recordAnswer,
    goToQuestion, showCorrectAnswer, nextQuestion, previousQuestion, returnToTopics, returnToCurrentList, leaveToHome,
  };
}
