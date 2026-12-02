import { useState } from "react";
import { INSTRUCTOR_MODE_CONFIG, RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import { getTicketTopics } from "../services/tickets";
import { TICKET_PROGRESS_KEY, readStorage, writeStorage } from "../storage";
import type { Question, RandomCategory, TicketCategory, TicketProgress, TopicEntry } from "../types";

type TicketProgressByCategory = Partial<Record<TicketCategory, Record<number, TicketProgress>>>;

function isTicketCategory(value: string): value is TicketCategory {
  return value === "instructor" || Object.hasOwn(RANDOM_TEST_CATEGORIES, value);
}

function isTicketProgress(value: unknown): value is TicketProgress {
  return typeof value === "object" && value !== null &&
    "correct" in value && typeof value.correct === "number" &&
    "mistakes" in value && typeof value.mistakes === "number" &&
    "passed" in value && typeof value.passed === "boolean" &&
    "completedAt" in value && typeof value.completedAt === "string";
}

function readTicketProgress(): TicketProgressByCategory {
  const stored = readStorage<unknown>(TICKET_PROGRESS_KEY, {});
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return {};

  const progressByCategory: TicketProgressByCategory = {};
  let hasFlatKeys = false;
  for (const [key, value] of Object.entries(stored)) {
    const separator = key.indexOf(":");
    if (separator !== -1) {
      hasFlatKeys = true;
      const category = key.slice(0, separator);
      const ticketNumber = Number(key.slice(separator + 1));
      if (isTicketCategory(category) && Number.isSafeInteger(ticketNumber) && ticketNumber > 0 && isTicketProgress(value)) {
        const categoryProgress = progressByCategory[category] ?? {};
        categoryProgress[ticketNumber] = value;
        progressByCategory[category] = categoryProgress;
      }
      continue;
    }

    if (!isTicketCategory(key) || typeof value !== "object" || value === null || Array.isArray(value)) continue;
    const categoryProgress = progressByCategory[key] ?? {};
    for (const [ticketNumberKey, progress] of Object.entries(value)) {
      const ticketNumber = Number(ticketNumberKey);
      if (Number.isSafeInteger(ticketNumber) && ticketNumber > 0 && isTicketProgress(progress)) {
        categoryProgress[ticketNumber] = progress;
      }
    }
    progressByCategory[key] = categoryProgress;
  }

  if (hasFlatKeys) {
    try {
      writeStorage(TICKET_PROGRESS_KEY, progressByCategory);
    } catch (error) {
      console.error(`Could not migrate local storage key "${TICKET_PROGRESS_KEY}".`, error);
    }
  }
  return progressByCategory;
}

export function useTickets() {
  const [tickets, setTickets] = useState<Question[][] | null>(null);
  const [category, setCategory] = useState<TicketCategory | null>(null);
  const [ticketProgress, setTicketProgress] = useState<TicketProgressByCategory>(readTicketProgress);
  const [ticketPreview, setTicketPreview] = useState<{ count: number; totalQuestions: number } | null>(null);

  function prepareTickets(topics: TopicEntry[], selectedCategory: TicketCategory) {
    setCategory(selectedCategory);
    setTickets(null);
    const selectedTopics = selectedCategory === "instructor" ? topics : getTicketTopics(topics, selectedCategory);
    const totalQuestions = selectedTopics.reduce((total, topic) => total + topic.count, 0);
    const ticketSize = selectedCategory === "instructor" ? INSTRUCTOR_MODE_CONFIG.ticketSize : 20;
    setTicketPreview({
      count: ticketSize ? Math.ceil(totalQuestions / ticketSize) : 0,
      totalQuestions,
    });
  }

  async function loadTicket(selectedCategory: TicketCategory, ticketNumber: number): Promise<Question[]> {
    const response = await fetch(
      `/api/questions/ticket?category=${encodeURIComponent(selectedCategory)}&number=${ticketNumber}`,
      { cache: "no-store" },
    );
    if (!response.ok) throw new Error(`Не вдалося завантажити білет (${response.status}).`);
    const data = await response.json() as { questions?: Question[] };
    if (!Array.isArray(data.questions)) throw new Error("Некоректний формат питань білета.");
    return data.questions;
  }

  function clearCategory() {
    setCategory(null);
    setTickets(null);
    setTicketPreview(null);
  }

  function recordTicketProgress(selectedCategory: TicketCategory, ticketNumber: number, progress: TicketProgress) {
    const nextProgress = {
      ...ticketProgress,
      [selectedCategory]: {
        ...ticketProgress[selectedCategory],
        [ticketNumber]: progress,
      },
    };
    setTicketProgress(nextProgress);
    writeStorage(TICKET_PROGRESS_KEY, nextProgress);
  }

  return { tickets, ticketPreview, category, ticketProgress, prepareTickets, loadTicket, clearCategory, recordTicketProgress };
}
