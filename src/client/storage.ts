import type { AnswerMode } from "./types";
import { removeUserStorageItem, setUserStorageItem } from "../../user-storage.js";

export const HISTORY_KEY = "roadwise-history";
export const ERRORS_KEY = "roadwise-errors";
export const TOPIC_PROGRESS_KEY = "roadwise-topic-progress";
export const CURRENT_TEST_KEY = "roadwise-test-progress";
export const ANSWER_MODE_KEY = "roadwise-answer-mode";
export const INSTRUCTOR_MODE_KEY = "roadwise-instructor-mode";
export const SAVED_KEY = "roadwise-saved";
export const TICKET_PROGRESS_KEY = "roadwise-ticket-progress";

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch (error) {
    console.error(`Could not read local storage key "${key}".`, error);
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T) {
  setUserStorageItem(key, JSON.stringify(value));
}

export function writeRawStorage(key: string, value: string) {
  setUserStorageItem(key, value);
}

export function removeStorage(key: string) {
  removeUserStorageItem(key);
}

export function getAnswerMode(): AnswerMode {
  const stored = localStorage.getItem(ANSWER_MODE_KEY);
  if (stored === "auto") return "auto-correct";
  return stored === "check" || stored === "auto-correct" ? stored : "instant";
}
