import { useAppContext } from "./AppState";
import { AppHeader } from "./components/AppHeader";
import { AppModals } from "./components/AppModals";
import { HomePage } from "./components/HomePage";
import { StatisticsPage } from "./components/StatisticsPage";
import { SettingsPage } from "./components/SettingsPage";
import { FeedbackPage } from "./components/FeedbackPage";
import { QuizPage } from "./components/QuizPage";
import { ResultPage } from "./components/ResultPage";
import { ErrorsPage } from "./components/ErrorsPage";
import { TicketsPage } from "./components/TicketsPage";
import { TopicsPage } from "./components/TopicsPage";
import { SavedPage } from "./components/SavedPage";
import { ErrorNotice, VisitorThanksNotice } from "./components/Notices";
import { formatDuration } from "./quiz";

function App() {
  const {
    view, setView, quiz, review, topicTests, tickets, ticketProgress, loading, loadingTopic, errorMessage, errorRetry,
    clearError, visitorThanksVisible, reportVisitorThanksReaction, search, setSearch, visibleTopics, availableTopics,
    totalQuestions, average, homeAverages, streakDays, topicProgressStats, resultStats, weeklyStats, weeklyMaximum,
    requestMode, requestTopic, requestTicket, requestSavedTest, openTickets, timerHidden, toggleTimerVisibility,
    shareStatus, shareSending, shareTestResult, feedbackMessage, setFeedbackMessage, feedbackContact, setFeedbackContact,
    feedbackStatus, feedbackSending, submitFeedback, setReportMessage, setReportStatus, setShowReportModal,
  } = useAppContext();
  const { errors, savedQuestions, errorQuestions, expandedSavedId, setExpandedSavedId, setConfirmClearSaved,
    toggleSavedQuestion, removeSavedQuestion } = review;
  const { topicProgress, lastOpenedTopic } = topicTests;
  const { history, selectedTopic, selectedTicket, selectedMode, questions, currentIndex, result, answerMode,
    interruptedTest, timerStartedAt, timerNow, currentQuestion, missedQuestions, answeredCount, incorrectCount, modeLabel,
    resumeInterruptedTest, changeAnswerMode, answerQuestion, recordAnswer, goToQuestion, showCorrectAnswer, nextQuestion,
    returnToTopics, returnToCurrentList } = quiz;

  return (
    <div className="client-app">
      <AppHeader />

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
      <AppModals />
    </div>
  );
}

export default App;
