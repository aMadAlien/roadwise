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
