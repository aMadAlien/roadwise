import { AVAILABLE_TOPICS, RANDOM_TEST_CATEGORIES } from "../../available-topics.js";
import type { SavedTopicTest, TopicEntry } from "./types";

export const DAILY_TOPIC_TEST_LIMIT = 3;
export const EXAM_PASS_PERCENT = 90;
export const MAX_MISTAKES_INSTRUCTOR = 6;

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

export function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function isTopicAvailable(topic: TopicEntry): boolean {
  const topicId = topic.file.replace(/\.json$/, "");
  return AVAILABLE_TOPICS.length === 0 || AVAILABLE_TOPICS.includes(topicId);
}

export function getLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getTestLabel(test: SavedTopicTest): string {
  switch (test.mode) {
    case "topic":
      return `тест за темою «${test.topic}»`;
    case "random":
      return test.instructorMode ? "іспит інструктора" : "випадковий іспит";
    case "ticket":
      return `білет ${test.ticket}${test.category === "instructor" ? " · інструкторський іспит" : test.category ? ` · категорія ${RANDOM_TEST_CATEGORIES[test.category].label}` : ""}`;
    case "saved":
      return "тест зі збережених питань";
    case "mistakes":
      return "тест за помилками";
  }
}

export function isSavedTopicTest(value: unknown): value is SavedTopicTest {
  if (!value || typeof value !== "object") return false;
  const saved = value as Partial<SavedTopicTest>;
  return (
    (saved.mode === "topic" || saved.mode === "random" || saved.mode === "mistakes" || saved.mode === "ticket" || saved.mode === "saved") &&
    (saved.mode !== "topic" || typeof saved.topic === "string") &&
    (saved.mode !== "ticket" || Number.isInteger(saved.ticket)) &&
    (saved.category === undefined || saved.category === "instructor" || Object.hasOwn(RANDOM_TEST_CATEGORIES, saved.category)) &&
    Number.isInteger(saved.currentIndex) &&
    Array.isArray(saved.questions) &&
    saved.questions.length > 0 &&
    saved.questions.every(
      (question) =>
        question &&
        typeof question.id === "string" &&
        typeof question.question === "string" &&
        Array.isArray(question.answers),
    )
  );
}
