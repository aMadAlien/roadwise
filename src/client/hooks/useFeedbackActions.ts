import { useState, type FormEvent } from "react";
import { sendFeedback, sendQuestionReport } from "../services/feedback";
import { shareResult } from "../services/shareResult";
import { writeRawStorage } from "../storage";
import type { useQuiz } from "./useQuiz";

interface Options {
  quiz: ReturnType<typeof useQuiz>;
  setRatingOpen: (open: boolean) => void;
}

export function useFeedbackActions({ quiz, setRatingOpen }: Options) {
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportStatus, setReportStatus] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackContact, setFeedbackContact] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const [shareSending, setShareSending] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingStatus, setRatingStatus] = useState("");

  function openReportModal() {
    setReportMessage("");
    setReportStatus("");
    setShowReportModal(true);
  }

  async function submitQuestionReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = quiz.questions[quiz.currentIndex];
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

  async function shareTestResult() {
    if (!quiz.result || shareSending) return;
    setShareSending(true);
    setShareStatus("Готуємо картку…");
    try {
      setShareStatus(await shareResult(quiz.result, quiz.selectedMode, quiz.selectedTicket));
    } catch (error) {
      setShareStatus(error instanceof Error && error.name === "AbortError" ? "Поширення скасовано." : error instanceof Error ? error.message : "Не вдалося підготувати результат.");
    } finally {
      setShareSending(false);
    }
  }

  function changeRating(value: number) {
    setRating(value);
    setRatingStatus("");
  }

  async function confirmRating() {
    if (!rating) return;
    writeRawStorage("roadwise-rating", String(rating));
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

  return {
    showReportModal, setShowReportModal, openReportModal, reportMessage, setReportMessage, reportStatus,
    reportSending, submitQuestionReport, feedbackMessage, setFeedbackMessage, feedbackContact,
    setFeedbackContact, feedbackStatus, feedbackSending, submitFeedback, shareStatus, shareSending,
    shareTestResult, rating, changeRating, ratingStatus, confirmRating,
  };
}
