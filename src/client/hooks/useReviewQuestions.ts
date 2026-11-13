import { useState } from "react";
import { loadQuestionsForTopics } from "../services/questions";
import { ERRORS_KEY, SAVED_KEY, readStorage, writeStorage } from "../storage";
import type { Question, TopicEntry } from "../types";

export function useReviewQuestions() {
  const [errors, setErrors] = useState<string[]>(() => readStorage(ERRORS_KEY, []));
  const [savedQuestions, setSavedQuestions] = useState<Question[]>(() => readStorage(SAVED_KEY, []));
  const [errorQuestions, setErrorQuestions] = useState<Question[]>([]);
  const [expandedSavedId, setExpandedSavedId] = useState<string | null>(null);
  const [confirmClearSaved, setConfirmClearSaved] = useState(false);

  async function loadMistakeQuestions(topics: TopicEntry[]) {
    const groups = await loadQuestionsForTopics(topics);
    const errorIds = new Set(errors);
    return groups.flat().filter((question) => errorIds.has(question.id));
  }

  async function loadErrorQuestions(topics: TopicEntry[]) {
    const groups = await loadQuestionsForTopics(topics);
    const questionsById = new Map(groups.flat().map((question) => [question.id, question]));
    setErrorQuestions(errors.map((id) => questionsById.get(id)).filter((question): question is Question => question !== undefined));
  }

  function clearErrorQuestions() {
    setErrorQuestions([]);
  }

  function getUpdatedErrors(questions: Question[]) {
    const nextErrors = errors.filter(
      (id) => !questions.some((question) => question.id === id && question.userAnswer === question.correctAnswer),
    );
    questions.forEach((question) => {
      if (question.userAnswer !== question.correctAnswer && !nextErrors.includes(question.id)) nextErrors.push(question.id);
    });
    return nextErrors;
  }

  function persistErrors(nextErrors: string[]) {
    writeStorage(ERRORS_KEY, nextErrors);
  }

  function toggleSavedQuestion(question: Question) {
    const alreadySaved = savedQuestions.some((saved) => saved.id === question.id);
    const updated = alreadySaved
      ? savedQuestions.filter((saved) => saved.id !== question.id)
      : [
          ...savedQuestions,
          {
            id: question.id,
            topic: question.topic,
            question: question.question,
            image: question.image,
            answers: question.answers,
            correctAnswer: question.correctAnswer,
            source: question.source,
            savedAt: new Date().toISOString(),
          },
        ];
    setSavedQuestions(updated);
    writeStorage(SAVED_KEY, updated);
  }

  function removeSavedQuestion(id: string) {
    const updated = savedQuestions.filter((question) => question.id !== id);
    setSavedQuestions(updated);
    writeStorage(SAVED_KEY, updated);
  }

  function clearSavedQuestions() {
    setSavedQuestions([]);
    writeStorage(SAVED_KEY, []);
    setConfirmClearSaved(false);
  }

  return {
    errors,
    savedQuestions,
    errorQuestions,
    expandedSavedId,
    setExpandedSavedId,
    confirmClearSaved,
    setConfirmClearSaved,
    loadMistakeQuestions,
    loadErrorQuestions,
    clearErrorQuestions,
    getUpdatedErrors,
    setErrors,
    persistErrors,
    toggleSavedQuestion,
    removeSavedQuestion,
    clearSavedQuestions,
  };
}
