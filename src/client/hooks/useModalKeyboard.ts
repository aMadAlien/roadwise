import { useEffect } from "react";

interface Options {
  showReportModal: boolean;
  reportSending: boolean;
  confirmClearSaved: boolean;
  closeClearSaved: () => void;
  showCategoryPicker: boolean;
  closeCategoryPicker: () => void;
  examFailedPrompt: boolean;
  closeExamFailedPrompt: () => void;
  ratingOpen: boolean;
  closeRating: () => void;
  bugReportThanksOpen: boolean;
  closeBugReportThanks: () => void;
  ticketsIntroOpen: boolean;
  closeTicketsIntro: () => void;
  surveyOpen: boolean;
  surveySending: boolean;
  closeSurvey: () => void;
  closeReport: () => void;
}

export function useModalKeyboard({
  showReportModal, reportSending, confirmClearSaved, closeClearSaved,
  showCategoryPicker, closeCategoryPicker, examFailedPrompt, closeExamFailedPrompt,
  ratingOpen, closeRating, bugReportThanksOpen, closeBugReportThanks,
  ticketsIntroOpen, closeTicketsIntro, surveyOpen, surveySending, closeSurvey, closeReport,
}: Options) {
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (showReportModal && !reportSending) closeReport();
      if (confirmClearSaved) closeClearSaved();
      if (showCategoryPicker) closeCategoryPicker();
      if (examFailedPrompt) closeExamFailedPrompt();
      if (ratingOpen) closeRating();
      if (bugReportThanksOpen) closeBugReportThanks();
      if (ticketsIntroOpen) closeTicketsIntro();
      if (surveyOpen && !surveySending) closeSurvey();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [
    showReportModal, reportSending, confirmClearSaved, showCategoryPicker, examFailedPrompt, ratingOpen,
    bugReportThanksOpen, ticketsIntroOpen, surveyOpen, surveySending,
  ]);
}
