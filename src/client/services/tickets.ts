import { RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import type { Question } from "../types";
import type { RandomCategory, TopicEntry } from "../types";

const CATEGORY_TOPIC_IDS = new Set(
  Object.values(RANDOM_TEST_CATEGORIES).flatMap(({ topicIds }) => topicIds),
);

export function getTicketTopics(topics: TopicEntry[], category: RandomCategory): TopicEntry[] {
  const categoryTopicIds = RANDOM_TEST_CATEGORIES[category].topicIds;
  return topics.filter((topic) => {
    const topicId = topic.file.replace(/\.json$/, "");
    return !CATEGORY_TOPIC_IDS.has(topicId) || categoryTopicIds.includes(topicId);
  });
}

export function generateTickets(groups: Question[][], ticketSize = 20, fillPartialTickets = false): Question[][] {
  const allQuestions = groups.flat();
  const questionsByTopic = new Map<string, Question[]>();
  allQuestions.forEach((question) => {
    const group = questionsByTopic.get(question.topic) ?? [];
    group.push(question);
    questionsByTopic.set(question.topic, group);
  });

  const ticketCount = Math.ceil(allQuestions.length / ticketSize);
  if (ticketCount === 0) return [];

  const tickets = Array.from({ length: ticketCount }, () => [] as Question[]);
  let ticketIndex = 0;
  questionsByTopic.forEach((topicQuestions) => {
    topicQuestions.forEach((question) => {
      tickets[ticketIndex].push(question);
      ticketIndex = (ticketIndex + 1) % ticketCount;
    });
  });
  if (fillPartialTickets && allQuestions.length >= ticketSize) {
    tickets.forEach((ticket, ticketIndex) => {
      const includedIds = new Set(ticket.map((question) => question.id));
      const startIndex = (ticketIndex * ticketSize) % allQuestions.length;
      for (let offset = 0; ticket.length < ticketSize && offset < allQuestions.length; offset += 1) {
        const question = allQuestions[(startIndex + offset) % allQuestions.length];
        if (!includedIds.has(question.id)) {
          ticket.push(question);
          includedIds.add(question.id);
        }
      }
    });
  }
  return tickets;
}
