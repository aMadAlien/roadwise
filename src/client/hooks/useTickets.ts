import { useState } from "react";
import { INSTRUCTOR_MODE_CONFIG } from "../../../available-topics.js";
import { getTicketTopics } from "../services/tickets";
import { TICKET_PROGRESS_KEY, readStorage, writeStorage } from "../storage";
import type { Question, RandomCategory, TicketCategory, TicketProgress, TopicEntry } from "../types";

export function useTickets() {
  const [tickets, setTickets] = useState<Question[][] | null>(null);
  const [category, setCategory] = useState<TicketCategory | null>(null);
  const [ticketProgress, setTicketProgress] = useState<Record<string, TicketProgress>>(() =>
    readStorage(TICKET_PROGRESS_KEY, {}),
  );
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
    const nextProgress = { ...ticketProgress, [`${selectedCategory}:${ticketNumber}`]: progress };
    setTicketProgress(nextProgress);
    writeStorage(TICKET_PROGRESS_KEY, nextProgress);
  }

  return { tickets, ticketPreview, category, ticketProgress, prepareTickets, loadTicket, clearCategory, recordTicketProgress };
}
