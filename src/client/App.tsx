import { useEffect } from "react";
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
import { ErrorNotice, TestAttemptLimitNotice, VisitorThanksNotice } from "./components/Notices";
import { TelegramGift } from "./components/Leaderboard";

function App({ onReady }: { onReady: () => void }) {
  const {
    view, setView, quiz, review, topicTests, tickets, ticketPreview, ticketCategory, ticketProgress, loading, loadingTopic, errorMessage, errorRetry,
    clearError, testAttemptLimitMessage, clearTestAttemptLimit, visitorThanksVisible, reportVisitorThanksReaction, search, setSearch, visibleTopics, availableTopics,
    totalQuestions, average, homeAverages, streakDays, topicProgressStats, resultStats, weeklyStats, weeklyMaximum, instructorMode, changeInstructorMode,
    requestMode, requestTopic, resetTopic, requestTicket, requestSavedTest, openTickets, selectTicketCategory, clearTicketCategory,
    shareStatus, shareSending, shareTestResult, feedbackMessage, setFeedbackMessage, feedbackContact, setFeedbackContact,
    feedbackStatus, feedbackSending, submitFeedback, openReportModal,
  } = useAppContext();
  const { errors, savedQuestions, errorQuestions, expandedSavedId, setExpandedSavedId, setConfirmClearSaved,
    toggleSavedQuestion, removeSavedQuestion } = review;
  const { topicProgress } = topicTests;
  const { history, selectedTopic, selectedTicket, selectedCategory, selectedInstructorMode, selectedMode, questions, currentIndex, result, answerMode,
    interruptedTest, timerStartedAt, timer, currentQuestion, missedQuestions, savedTopicTests, completedTopicTests, reviewingCompletedTopic,
    resumeInterruptedTest, changeAnswerMode, answerQuestion, recordAnswer, goToQuestion, showCorrectAnswer, nextQuestion,
    previousQuestion, returnToTopics, returnToCurrentList, leaveToHome } = quiz;

  useEffect(() => {
    if (!loading) onReady();
  }, [loading, onReady]);

  return (
    <div className={`client-app${view === "quiz" ? " is-quiz-active" : ""}`}>
      {/* {view === "quiz" && ( */}
        <div className="client-snowfall" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => (
            <img key={index} src="/images/design/snowflake.webp" alt="" />
          ))}
        </div>
      {/* )} */}
      {view !== "quiz" && <AppHeader />}

      <main className={"client-main " + (view === "quiz" ? "quiz-active" : "client-main--bg")}>

        {
          view === "quiz" ? "" : <span className="client-main--bg-overlay"><span /></span>
        }
        {errorMessage && <ErrorNotice message={errorMessage} retry={errorRetry} loading={loading || loadingTopic} onClose={clearError} />}
        <TestAttemptLimitNotice message={testAttemptLimitMessage} onClose={clearTestAttemptLimit} />
        {visitorThanksVisible && <VisitorThanksNotice onReaction={reportVisitorThanksReaction} />}

        {view === "home" && (
          <HomePage {...{
            setView, interruptedTest, resumeInterruptedTest, history, average, homeAverages,
            streakDays, topicProgressStats, requestMode, errors,
            savedQuestions, openTickets, instructorMode,
          }} />
        )}

        {view === "topics" && <TopicsPage {...{ setView, search, setSearch, loading, visibleTopics, topicProgress, savedTopicTests, completedTopicTests, loadingTopic, requestTopic, resetTopic }} />}

        {view === "tickets" && (
          <TicketsPage
            tickets={tickets}
            ticketPreview={ticketPreview}
            category={ticketCategory}
            instructorMode={instructorMode}
            ticketProgress={ticketProgress}
            loading={loadingTopic}
            onHome={() => setView("home")}
            onSelectCategory={selectTicketCategory}
            onChangeCategory={clearTicketCategory}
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

        {view === "settings" && <SettingsPage {...{ setView, answerMode, changeAnswerMode, instructorMode, changeInstructorMode }} />}

        {view === "feedback" && (
          <FeedbackPage {...{
            setView, submitFeedback, feedbackMessage, setFeedbackMessage, feedbackContact,
            setFeedbackContact, feedbackSending, feedbackStatus,
          }} />
        )}

        {view === "quiz" && currentQuestion && (selectedMode !== "topic" || selectedTopic) && (
          <QuizPage
            {...{
              selectedMode, selectedInstructorMode, leaveToHome, returnToTopics, returnToCurrentList, timerStartedAt, timer, questions,
              currentIndex, goToQuestion, currentQuestion, savedQuestions, toggleSavedQuestion,
              answerQuestion, showCorrectAnswer, answerMode, recordAnswer, nextQuestion, previousQuestion,
            }}
            onReport={openReportModal}
          />
        )}

        {view === "result" && result && (
          <ResultPage {...{
            result, selectedMode, missedQuestions, questions, reviewingCompletedTopic, selectedTopic, requestTopic, returnToTopics, requestMode,
            selectedTicket, selectedCategory, requestTicket, errors, savedQuestions, requestSavedTest, openTickets, setView,
            shareSending, shareTestResult, shareStatus,
          }} />
        )}
      </main>
      <TelegramGift />
      <AppModals />
    </div>
  );
}

export default App;
