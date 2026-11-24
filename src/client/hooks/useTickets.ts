import { useState } from "react";
import { loadQuestionsForTopics } from "../services/questions";
import { generateTickets, getTicketTopics } from "../services/tickets";
import { TICKET_PROGRESS_KEY, readStorage, writeStorage } from "../storage";
import type { Question, RandomCategory, TicketProgress, TopicEntry } from "../types";

export function useTickets() {
  const [tickets, setTickets] = useState<Question[][] | null>(null);
  const [category, setCategory] = useState<RandomCategory | null>(null);
  const [ticketSets, setTicketSets] = useState<Partial<Record<RandomCategory, Question[][]>>>({});
  const [questionCache, setQuestionCache] = useState<Record<string, Question[]>>({});
  const [ticketProgress, setTicketProgress] = useState<Record<string, TicketProgress>>(() =>
    readStorage(TICKET_PROGRESS_KEY, {}),
  );

  async function loadTickets(topics: TopicEntry[], selectedCategory: RandomCategory): Promise<Question[][]> {
    setCategory(selectedCategory);
    const cachedTickets = ticketSets[selectedCategory];
    if (cachedTickets) {
      setTickets(cachedTickets);
      return cachedTickets;
    }
    setTickets(null);
    const selectedTopics = getTicketTopics(topics, selectedCategory);
    const missingTopics = selectedTopics.filter((topic) => !Object.hasOwn(questionCache, topic.file));
    const loadedGroups = await loadQuestionsForTopics(missingTopics);
    const nextQuestionCache = { ...questionCache };
    missingTopics.forEach((topic, index) => {
      nextQuestionCache[topic.file] = loadedGroups[index];
    });
    setQuestionCache(nextQuestionCache);
    const groups = selectedTopics.map((topic) => {
      const questions = nextQuestionCache[topic.file];
      if (!questions) throw new Error(`Не вдалося завантажити питання теми «${topic.topic}».`);
      return questions;
    });
    const generatedTickets = generateTickets(groups);
    setTicketSets((current) => ({ ...current, [selectedCategory]: generatedTickets }));
    setTickets(generatedTickets);
    return generatedTickets;
  }

  function clearCategory() {
    setCategory(null);
    setTickets(null);
  }

  function recordTicketProgress(selectedCategory: RandomCategory, ticketNumber: number, progress: TicketProgress) {
    const nextProgress = { ...ticketProgress, [`${selectedCategory}:${ticketNumber}`]: progress };
    setTicketProgress(nextProgress);
    writeStorage(TICKET_PROGRESS_KEY, nextProgress);
  }

  return { tickets, category, ticketProgress, loadTickets, clearCategory, recordTicketProgress };
}
