import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReviewQuestions } from "./useReviewQuestions";
import { useStatistics } from "./useStatistics";
import { useTargetedSurvey } from "./useTargetedSurvey";
import { useTickets } from "./useTickets";
import { useTopicTests } from "./useTopicTests";
import { useQuiz } from "./useQuiz";
import { useAppBootstrap } from "./useAppBootstrap";
import { useFeedbackActions } from "./useFeedbackActions";
import { useModalKeyboard } from "./useModalKeyboard";
import { useTestActions } from "./useTestActions";
import { useLeaderboard } from "./useLeaderboard";
import { isTopicAvailable } from "../quiz";
import { INSTRUCTOR_MODE_KEY, writeRawStorage } from "../storage";
import type { RandomCategory, View } from "../types";

export function useAppState() {
  const [view, setView] = useState<View>("home");
  const [search, setSearch] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [errorRetry, setErrorRetry] = useState<(() => void) | null>(null);
  const [testAttemptLimitMessage, setTestAttemptLimitMessage] = useState("");
  const testAttemptLimitTimeout = useRef<number | null>(null);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState<RandomCategory | "">("");
  const [rememberCategory, setRememberCategory] = useState(false);
  const [instructorMode, setInstructorMode] = useState(() => localStorage.getItem(INSTRUCTOR_MODE_KEY) === "1");

  function changeInstructorMode(enabled: boolean) {
    setInstructorMode(enabled);
    writeRawStorage(INSTRUCTOR_MODE_KEY, enabled ? "1" : "0");
  }

  function showError(message: string, retry?: () => void) {
    setErrorMessage(message);
    setErrorRetry(() => retry ?? null);
  }

  function clearError() {
    setErrorMessage("");
    setErrorRetry(null);
  }

  function clearTestAttemptLimit() {
    if (testAttemptLimitTimeout.current !== null) {
      window.clearTimeout(testAttemptLimitTimeout.current);
      testAttemptLimitTimeout.current = null;
    }
    setTestAttemptLimitMessage("");
  }

  function showTestAttemptLimit(message: string) {
    if (testAttemptLimitTimeout.current !== null) window.clearTimeout(testAttemptLimitTimeout.current);
    setTestAttemptLimitMessage(message);
    testAttemptLimitTimeout.current = window.setTimeout(() => {
      testAttemptLimitTimeout.current = null;
      setTestAttemptLimitMessage("");
    }, 5000);
  }

  useEffect(() => () => {
    if (testAttemptLimitTimeout.current !== null) window.clearTimeout(testAttemptLimitTimeout.current);
  }, []);

  const bootstrap = useAppBootstrap({ showError, clearError });
  const leaderboard = useLeaderboard(view, bootstrap.promptsReady, showTestAttemptLimit);
  const review = useReviewQuestions();
  const tickets = useTickets();
  const topicTests = useTopicTests();
  const quiz = useQuiz({
    view,
    setView,
    topics: bootstrap.topics,
    review,
    topicTests,
    recordTicketProgress: tickets.recordTicketProgress,
    showError,
    clearError,
    checkTargetedSurvey: () => survey.checkTargetedSurvey(),
    recordLeaderboardScore: leaderboard.recordScore,
  });

  useLayoutEffect(() => {
    if (bootstrap.savedTest) quiz.setInterruptedTest(bootstrap.savedTest);
  }, [bootstrap.savedTest]);

  const availableTopics = useMemo(
    () => bootstrap.topics.filter(isTopicAvailable),
    [bootstrap.topics],
  );
  const visibleTopics = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("uk");
    return bootstrap.topics.filter((topic) => topic.topic.toLocaleLowerCase("uk").includes(normalizedSearch));
  }, [bootstrap.topics, search]);
  const totalQuestions = availableTopics.reduce((total, topic) => total + topic.count, 0);
  const average = quiz.history.length
    ? Math.round(quiz.history.reduce((total, item) => total + item.percent, 0) / quiz.history.length)
    : null;
  const statistics = useStatistics(quiz.history, availableTopics, topicTests.topicProgress);
  const survey = useTargetedSurvey({
    loading: bootstrap.loading,
    promptsReady: bootstrap.promptsReady,
    ratingOpen: bootstrap.ratingOpen,
    otherPromptOpen: leaderboard.nameOpen || leaderboard.inviteOpen || leaderboard.welcomeOpen || leaderboard.telegramLoginOpen || leaderboard.dailyReward > 0,
  });
  const feedback = useFeedbackActions({ quiz, setRatingOpen: bootstrap.setRatingOpen });
  const actions = useTestActions({
    setView,
    availableTopics,
    quiz,
    review,
    tickets,
    topicTests,
    showError,
    showTestAttemptLimit,
    clearError,
    setShowCategoryPicker,
    setCategoryChoice,
    setRememberCategory,
    rememberCategory,
    instructorMode,
  });

  useModalKeyboard({
    showReportModal: feedback.showReportModal,
    reportSending: feedback.reportSending,
    closeReport: () => feedback.setShowReportModal(false),
    confirmClearSaved: review.confirmClearSaved,
    closeClearSaved: () => review.setConfirmClearSaved(false),
    showCategoryPicker,
    closeCategoryPicker: () => setShowCategoryPicker(false),
    examFailedPrompt: quiz.examFailedPrompt,
    closeExamFailedPrompt: () => quiz.setExamFailedPrompt(false),
    leaveTestPrompt: quiz.leaveDestination !== null,
    closeLeaveTestPrompt: () => quiz.setLeaveDestination(null),
    ratingOpen: bootstrap.ratingOpen,
    closeRating: () => bootstrap.setRatingOpen(false),
    bugReportThanksOpen: bootstrap.bugReportThanksOpen,
    closeBugReportThanks: () => bootstrap.setBugReportThanksOpen(false),
    surveyOpen: survey.surveyOpen,
    surveySending: survey.surveySending,
    closeSurvey: survey.closeTargetedSurvey,
    nameOpen: leaderboard.nameOpen,
    closeName: leaderboard.closeName,
    inviteOpen: leaderboard.inviteOpen,
    closeInvite: () => leaderboard.dismissInvite(),
    welcomeOpen: leaderboard.welcomeOpen,
    closeWelcome: () => leaderboard.setWelcomeOpen(false),
    dailyRewardOpen: leaderboard.dailyReward > 0,
    closeDailyReward: leaderboard.dismissDailyReward,
    telegramLoginOpen: leaderboard.telegramLoginOpen,
    telegramLoginLoading: leaderboard.telegramLoginLoading,
    closeTelegramLogin: leaderboard.closeTelegramLogin,
  });

  return {
    view,
    setView,
    quiz,
    leaderboard,
    review,
    topicTests,
    tickets: tickets.tickets,
    ticketPreview: tickets.ticketPreview,
    ticketCategory: tickets.category,
    ticketProgress: tickets.ticketProgress,
    loading: bootstrap.loading,
    errorMessage,
    errorRetry,
    clearError,
    testAttemptLimitMessage,
    clearTestAttemptLimit,
    visitorThanksVisible: bootstrap.visitorThanksVisible,
    reportVisitorThanksReaction: bootstrap.reportVisitorThanksReaction,
    search,
    setSearch,
    visibleTopics,
    availableTopics,
    totalQuestions,
    average,
    ...statistics,
    ...actions,
    ...feedback,
    survey,
    bugReportThanksOpen: bootstrap.bugReportThanksOpen,
    setBugReportThanksOpen: bootstrap.setBugReportThanksOpen,
    ratingOpen: bootstrap.ratingOpen,
    setRatingOpen: bootstrap.setRatingOpen,
    showCategoryPicker,
    setShowCategoryPicker,
    categoryChoice,
    setCategoryChoice,
    rememberCategory,
    setRememberCategory,
    instructorMode,
    changeInstructorMode,
  };
}
