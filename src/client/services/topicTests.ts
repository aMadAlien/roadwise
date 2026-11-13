import { DAILY_TOPIC_TEST_LIMIT, getLocalDateKey } from "../quiz";
import type { HistoryEntry, Question, TopicEntry } from "../types";

export function hasReachedTopicTestLimit(topic: TopicEntry, history: HistoryEntry[]): boolean {
  const dateKey = getLocalDateKey(new Date());
  const testsToday = history.filter(
    (item) =>
      item.mode === "topic" &&
      item.topic === topic.topic &&
      getLocalDateKey(new Date(item.date)) === dateKey,
  ).length;
  return testsToday >= DAILY_TOPIC_TEST_LIMIT;
}

export async function loadTopicQuestions(topic: TopicEntry): Promise<Question[]> {
  const response = await fetch(`/questions.by-topic/${encodeURIComponent(topic.file)}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Не вдалося завантажити питання (${response.status}).`);
  const questions = (await response.json()) as Question[];
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("У цій темі поки немає питань.");
  }
  return questions;
}
