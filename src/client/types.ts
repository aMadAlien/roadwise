import { RANDOM_TEST_CATEGORIES } from "../../available-topics.js";

export type View = "home" | "topics" | "tickets" | "saved" | "errors" | "results" | "settings" | "feedback" | "quiz" | "result";
export type AnswerMode = "check" | "instant" | "auto-correct";
export type TestMode = "topic" | "random" | "mistakes" | "ticket" | "saved";
export type RandomCategory = keyof typeof RANDOM_TEST_CATEGORIES;
export type TicketCategory = RandomCategory | "instructor";
export type SurveyQuestion =
  | { title: string; type: "choice"; options: string[] }
  | { title: string; type: "choice-other"; options: string[] }
  | { title: string; type: "stars"; options: string[] }
  | { title: string; type: "slider" };

export interface TopicEntry {
  topic: string;
  file: string;
  count: number;
}

export interface Question {
  id: string;
  topic: string;
  question: string;
  image: string | null;
  answers: string[];
  correctAnswer: number | null;
  source?: {
    file: string;
    page: number;
    number: number;
  } | null;
  savedAt?: string;
  userAnswer?: number;
  pendingAnswer?: number;
  showCorrectAnswer?: boolean;
}

export interface HistoryEntry {
  percent: number;
  correct: number;
  total: number;
  passed: boolean;
  mode: string;
  topic: string | null;
  durationMs: number | null;
  date: string;
}

export interface TestResult {
  correct: number;
  total: number;
  passed: boolean;
  durationMs: number | null;
}

export interface CompletedTopicTest {
  topic: string;
  questions: Question[];
  result: TestResult;
}

export interface TopicProgress {
  status: "started" | "completed";
  mistakes?: number;
  percent?: number;
  completedAt?: string;
}

export interface SavedTopicTest {
  mode: TestMode;
  topic: string | null;
  currentIndex: number;
  questions: Question[];
  category?: TicketCategory;
  instructorMode?: boolean;
  startedAt?: number;
  ticket?: number;
}

export interface TicketProgress {
  correct: number;
  mistakes: number;
  passed: boolean;
  completedAt: string;
}
