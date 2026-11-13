import { useState } from "react";
import { loadQuestionsForTopics } from "../services/questions";
import { generateTickets } from "../services/tickets";
import { TICKET_PROGRESS_KEY, readStorage, writeStorage } from "../storage";
import type { Question, TicketProgress, TopicEntry } from "../types";

export function useTickets() {
  const [tickets, setTickets] = useState<Question[][] | null>(null);
  const [ticketProgress, setTicketProgress] = useState<Record<number, TicketProgress>>(() =>
    readStorage(TICKET_PROGRESS_KEY, {}),
  );

  async function loadTickets(topics: TopicEntry[]): Promise<Question[][]> {
    if (tickets) return tickets;
    const groups = await loadQuestionsForTopics(topics);
    const generatedTickets = generateTickets(groups);
    setTickets(generatedTickets);
    return generatedTickets;
  }

  function recordTicketProgress(ticketNumber: number, progress: TicketProgress) {
    const nextProgress = { ...ticketProgress, [ticketNumber]: progress };
    setTicketProgress(nextProgress);
    writeStorage(TICKET_PROGRESS_KEY, nextProgress);
  }

  return { tickets, ticketProgress, loadTickets, recordTicketProgress };
}
