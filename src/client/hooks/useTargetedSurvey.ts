import { useEffect, useState, type FormEvent } from "react";
import type { SurveyQuestion } from "../types";

export const targetedSurveyQuestions: SurveyQuestion[] = [
  { title: "З якою метою ти найчастіше заходиш на Roadwise?", type: "choice", options: ["Готуюся до теоретичного іспиту", "Вчу окремі теми", "Повторюю складні питання", "Тренуюсь для себе", "Все одразу"] },
  { title: "Який формат тренування використовуєш найчастіше?", type: "choice", options: ["За темами", "За білетами", "Випадковий іспит", "Мої помилки"] },
  { title: "Чого тобі найбільше бракує або що варто покращити?", type: "choice-other", options: ["Пояснень до відповідей", "Більше різних режимів тренування", "Зручнішого повторення помилок", "Можливості зберігати питання по категоріях", "Нічого, усе необхідне є"] },
  { title: "Наскільки вам зручно користуватися сайтом?", type: "stars", options: ["1", "2", "3", "4", "5"] },
  { title: "Наскільки ймовірно, що порадиш Roadwise друзям?", type: "slider" },
];

const isSurveyPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  new URLSearchParams(window.location.search).get("survey-test") === "1";
const surveyPreviewSession = isSurveyPreview ? crypto.randomUUID() : null;

export function useTargetedSurvey({ loading, promptsReady, ratingOpen, ticketsIntroOpen }: {
  loading: boolean;
  promptsReady: boolean;
  ratingOpen: boolean;
  ticketsIntroOpen: boolean;
}) {
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyAvailable, setSurveyAvailable] = useState(false);
  const [surveyIndex, setSurveyIndex] = useState(0);
  const [surveyAnswer, setSurveyAnswer] = useState("");
  const [surveyOtherAnswer, setSurveyOtherAnswer] = useState("");
  const [surveyStatus, setSurveyStatus] = useState("");
  const [surveySending, setSurveySending] = useState(false);

  function targetedSurveyEndpoint(path: string) {
    return isSurveyPreview
      ? `${path}?survey-test=1&session=${encodeURIComponent(surveyPreviewSession ?? "")}`
      : path;
  }

  async function checkTargetedSurvey() {
    try {
      const response = await fetch(targetedSurveyEndpoint("/api/targeted-feedback-prompt"), { cache: "no-store" });
      const payload = (await response.json()) as { show?: boolean; questionIndex?: number };
      if (!response.ok) throw new Error("Не вдалося перевірити доступність опитування.");
      if (payload.show) {
        setSurveyIndex(payload.questionIndex ?? 0);
        setSurveyAvailable(true);
      }
    } catch (error) {
      console.error("Could not check targeted feedback prompt.", error);
    }
  }

  useEffect(() => {
    if (!loading) void checkTargetedSurvey();
  }, [loading]);

  useEffect(() => {
    if (promptsReady && surveyAvailable && !ratingOpen && !ticketsIntroOpen) setSurveyOpen(true);
  }, [promptsReady, surveyAvailable, ratingOpen, ticketsIntroOpen]);

  function closeTargetedSurvey() {
    setSurveyOpen(false);
    setSurveyAvailable(false);
    void fetch(targetedSurveyEndpoint("/api/targeted-feedback-dismiss"), { method: "POST", keepalive: true })
      .then((response) => {
        if (!response.ok) throw new Error(`Не вдалося закрити опитування (${response.status}).`);
      })
      .catch((error: unknown) => console.error("Could not dismiss targeted feedback survey.", error));
  }

  async function submitTargetedSurveyAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = targetedSurveyQuestions[surveyIndex];
    if (!question) return;
    const answer = question.type === "choice-other" && surveyAnswer === "Інше"
      ? `Інше: ${surveyOtherAnswer.trim()}`
      : question.type === "slider"
        ? surveyAnswer || "5"
        : surveyAnswer;
    if (!answer.trim()) return;
    setSurveySending(true);
    setSurveyStatus("Надсилаємо відповідь…");
    try {
      const response = await fetch(targetedSurveyEndpoint("/api/targeted-feedback"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionIndex: surveyIndex, answer }),
      });
      const payload = (await response.json()) as { complete?: boolean; questionIndex?: number; error?: string };
      if (!response.ok) throw new Error(payload.error || "Не вдалося надіслати відповідь.");
      if (payload.complete) {
        setSurveyIndex(targetedSurveyQuestions.length);
        setSurveyAvailable(false);
        setSurveyStatus("");
      } else {
        setSurveyIndex(payload.questionIndex ?? surveyIndex + 1);
        setSurveyAnswer("");
        setSurveyOtherAnswer("");
        setSurveyStatus("");
      }
    } catch (error) {
      setSurveyStatus(error instanceof Error ? error.message : "Не вдалося надіслати відповідь.");
    } finally {
      setSurveySending(false);
    }
  }

  return { surveyOpen, setSurveyOpen, surveyIndex, surveyAnswer, setSurveyAnswer, surveyOtherAnswer,
    setSurveyOtherAnswer, surveyStatus, surveySending, checkTargetedSurvey, closeTargetedSurvey,
    submitTargetedSurveyAnswer };
}
