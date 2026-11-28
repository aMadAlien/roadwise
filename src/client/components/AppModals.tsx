import { useAppContext } from "../AppState";
import { CategoryPickerModal, ExamFailedModal, LeaveTestModal, ResumeTestModal, TicketsIntroModal } from "./TestModals";
import { BugReportThanksModal, RatingModal, ReportQuestionModal } from "./FeedbackModals";
import { LoadingNotice } from "./Notices";
import { ClearSavedModal } from "./ClearSavedModal";
import { TargetedSurveyModal } from "./TargetedSurveyModal";

export function AppModals() {
  const {
    loadingTopic, quiz, review, survey, startPendingTest, showCategoryPicker, setShowCategoryPicker,
    categoryChoice, setCategoryChoice, rememberCategory, setRememberCategory, startMode,
    showReportModal, setShowReportModal, reportMessage, setReportMessage, reportStatus, reportSending, submitQuestionReport,
    ticketsIntroOpen, closeTicketsIntro, openTickets, ratingOpen, setRatingOpen, rating, changeRating, ratingStatus, confirmRating,
    bugReportThanksOpen, setBugReportThanksOpen,
  } = useAppContext();
  const { pendingTopic, setPendingTopic, pendingTicket, setPendingTicket, setPendingTicketCategory, interruptedTest, pendingMode, setPendingMode,
    resumeInterruptedTest, examFailedPrompt, selectedMode, incorrectCount, setExamFailedPrompt, currentQuestion,
    leaveDestination, setLeaveDestination, confirmLeaveTest } = quiz;
  const { confirmClearSaved, savedQuestions, clearSavedQuestions, setConfirmClearSaved } = review;
  return (
    <>
      {loadingTopic && <LoadingNotice />}
      {(pendingTopic || pendingTicket !== null) && interruptedTest && (
        <ResumeTestModal
          test={interruptedTest}
          forMode={false}
          onResume={resumeInterruptedTest}
          onStartNew={startPendingTest}
          onCancel={() => { setPendingTopic(null); setPendingTicket(null); setPendingTicketCategory(null); }}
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
      {leaveDestination && <LeaveTestModal onLeave={confirmLeaveTest} onCancel={() => setLeaveDestination(null)} />}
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
          onRatingChange={changeRating}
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
    </>
  );
}
