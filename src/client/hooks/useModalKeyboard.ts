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
  leaveTestPrompt: boolean;
  closeLeaveTestPrompt: () => void;
  ratingOpen: boolean;
  closeRating: () => void;
  bugReportThanksOpen: boolean;
  closeBugReportThanks: () => void;
  surveyOpen: boolean;
  surveySending: boolean;
  closeSurvey: () => void;
  closeReport: () => void;
  nameOpen: boolean;
  closeName: () => void;
  inviteOpen: boolean;
  closeInvite: () => void;
  welcomeOpen: boolean;
  closeWelcome: () => void;
  dailyRewardOpen: boolean;
  closeDailyReward: () => void;
  telegramLoginOpen: boolean;
  telegramLoginLoading: boolean;
  closeTelegramLogin: () => void;
}

export function useModalKeyboard({
  showReportModal, reportSending, confirmClearSaved, closeClearSaved,
  showCategoryPicker, closeCategoryPicker, examFailedPrompt, closeExamFailedPrompt, leaveTestPrompt, closeLeaveTestPrompt,
  ratingOpen, closeRating, bugReportThanksOpen, closeBugReportThanks,
  surveyOpen, surveySending, closeSurvey, closeReport, nameOpen, closeName, inviteOpen, closeInvite, welcomeOpen, closeWelcome,
  dailyRewardOpen, closeDailyReward, telegramLoginOpen, telegramLoginLoading, closeTelegramLogin,
}: Options) {
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (leaveTestPrompt) {
        closeLeaveTestPrompt();
        return;
      }
      if (showReportModal && !reportSending) closeReport();
      if (confirmClearSaved) closeClearSaved();
      if (showCategoryPicker) closeCategoryPicker();
      if (examFailedPrompt) closeExamFailedPrompt();
      if (ratingOpen) closeRating();
      if (bugReportThanksOpen) closeBugReportThanks();
      if (surveyOpen && !surveySending) closeSurvey();
      if (nameOpen) closeName();
      if (inviteOpen) closeInvite();
      if (welcomeOpen) closeWelcome();
      if (dailyRewardOpen) closeDailyReward();
      if (telegramLoginOpen && !telegramLoginLoading) closeTelegramLogin();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [
    showReportModal, reportSending, confirmClearSaved, showCategoryPicker, examFailedPrompt, leaveTestPrompt, ratingOpen,
    bugReportThanksOpen, surveyOpen, surveySending, nameOpen, closeName, inviteOpen, welcomeOpen, dailyRewardOpen,
    telegramLoginOpen, telegramLoginLoading, closeTelegramLogin,
  ]);
}
