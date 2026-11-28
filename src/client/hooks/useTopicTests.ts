import { useState } from "react";
import { shuffle } from "../quiz";
import { loadTopicQuestions } from "../services/topicTests";
import { TOPIC_PROGRESS_KEY, readStorage, writeStorage } from "../storage";
import type { TopicEntry, TopicProgress } from "../types";

export function useTopicTests() {
  const [topicProgress, setTopicProgress] = useState<Record<string, TopicProgress>>(() =>
    readStorage(TOPIC_PROGRESS_KEY, {}),
  );
  function markTopicOpened(topic: TopicEntry) {
    const topicId = topic.file.replace(/\.json$/, "");
    const nextProgress = {
      ...topicProgress,
      [topicId]: { status: "started" as const },
    };
    setTopicProgress(nextProgress);
    writeStorage(TOPIC_PROGRESS_KEY, nextProgress);
  }

  async function prepareTopicTest(topic: TopicEntry) {
    const questions = await loadTopicQuestions(topic);
    const shuffledQuestions = shuffle(questions);
    markTopicOpened(topic);
    return shuffledQuestions;
  }

  function markTopicAnswered(topic: TopicEntry) {
    const topicId = topic.file.replace(/\.json$/, "");
    if (!topicId) return;
    const progress = {
      ...readStorage<Record<string, TopicProgress>>(TOPIC_PROGRESS_KEY, {}),
      [topicId]: { status: "started" as const },
    };
    setTopicProgress(progress);
    writeStorage(TOPIC_PROGRESS_KEY, progress);
  }

  function getCompletedTopicProgress(topic: TopicEntry | null, mistakes: number, percent: number, completedAt: string) {
    const topicId = topic?.file.replace(/\.json$/, "");
    return topicId
      ? {
          ...topicProgress,
          [topicId]: {
            status: "completed" as const,
            mistakes,
            percent,
            completedAt,
          },
        }
      : topicProgress;
  }

  function persistTopicProgress(progress: Record<string, TopicProgress>) {
    writeStorage(TOPIC_PROGRESS_KEY, progress);
  }

  function clearTopicProgress(topic: TopicEntry) {
    const progress = { ...readStorage<Record<string, TopicProgress>>(TOPIC_PROGRESS_KEY, {}) };
    delete progress[topic.file.replace(/\.json$/, "")];
    writeStorage(TOPIC_PROGRESS_KEY, progress);
    setTopicProgress(progress);
  }

  return {
    topicProgress,
    setTopicProgress,
    prepareTopicTest,
    markTopicAnswered,
    getCompletedTopicProgress,
    persistTopicProgress,
    clearTopicProgress,
  };
}
