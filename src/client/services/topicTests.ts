import type { Question, TopicEntry } from "../types";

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
