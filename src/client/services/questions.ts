import type { Question, TopicEntry } from "../types";

export async function loadQuestionsForTopics(topics: TopicEntry[]): Promise<Question[][]> {
  return Promise.all(
    topics.map(async (topic) => {
      const response = await fetch(`/questions.by-topic/${encodeURIComponent(topic.file)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Не вдалося завантажити тему «${topic.topic}» (${response.status}).`);
      const questions = (await response.json()) as Question[];
      if (!Array.isArray(questions)) throw new Error(`Некоректний формат питань теми «${topic.topic}».`);
      return questions;
    }),
  );
}
