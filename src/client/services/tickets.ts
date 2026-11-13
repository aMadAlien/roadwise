import type { Question } from "../types";

export function generateTickets(groups: Question[][]): Question[][] {
  const allQuestions = groups.flat();
  const questionsByTopic = new Map<string, Question[]>();
  allQuestions.forEach((question) => {
    const group = questionsByTopic.get(question.topic) ?? [];
    group.push(question);
    questionsByTopic.set(question.topic, group);
  });

  const ticketCount = Math.ceil(allQuestions.length / 20);
  if (ticketCount === 0) return [];

  const tickets = Array.from({ length: ticketCount }, () => [] as Question[]);
  let ticketIndex = 0;
  questionsByTopic.forEach((topicQuestions) => {
    topicQuestions.forEach((question) => {
      tickets[ticketIndex].push(question);
      ticketIndex = (ticketIndex + 1) % ticketCount;
    });
  });
  return tickets;
}
