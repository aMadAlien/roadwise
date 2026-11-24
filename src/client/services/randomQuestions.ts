import type { Question, RandomCategory } from "../types";

export async function loadRandomQuestions(count: number, category?: RandomCategory): Promise<Question[]> {
  const categoryParam = category ? `&category=${encodeURIComponent(category)}` : "";
  const response = await fetch(`/api/questions/random?count=${count}${categoryParam}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    let payload: { error?: string } | null = null;
    try {
      payload = (await response.json()) as { error?: string } | null;
    } catch (error) {
      console.warn("Could not read random question error response.", error);
    }
    throw new Error(payload?.error || `Не вдалося завантажити випадкові питання (${response.status}).`);
  }
  const payload = (await response.json()) as { questions?: Question[] };
  if (!Array.isArray(payload.questions)) throw new Error("Сервер повернув питання в невідомому форматі.");
  return payload.questions;
}
