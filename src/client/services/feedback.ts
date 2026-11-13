import type { Question } from "../types";

async function postMessage(endpoint: string, body: object): Promise<void> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(payload.error || "Не вдалося надіслати повідомлення.");
}

export function sendQuestionReport(message: string, question: Question): Promise<void> {
  return postMessage("/api/report-question", {
    message,
    question: {
      id: question.id,
      topic: question.topic,
      text: question.question,
      selectedAnswer: question.userAnswer === undefined ? null : question.answers[question.userAnswer],
    },
  });
}

export function sendFeedback(message: string, contact: string): Promise<void> {
  return postMessage("/api/feedback", { message, contact });
}
