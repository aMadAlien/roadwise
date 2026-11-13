import { useMemo } from "react";
import { EXAM_PASS_PERCENT, getLocalDateKey, getUtcDateKey } from "../quiz";
import type { HistoryEntry, TopicEntry, TopicProgress } from "../types";

export function useStatistics(history: HistoryEntry[], availableTopics: TopicEntry[], topicProgress: Record<string, TopicProgress>) {
  const homeAverages = useMemo(() => {
    const todayKey = getUtcDateKey(new Date());
    const weekStart = new Date();
    weekStart.setUTCHours(0, 0, 0, 0);
    weekStart.setUTCDate(weekStart.getUTCDate() - 6);
    const weekStartKey = getUtcDateKey(weekStart);
    const averageFor = (entries: HistoryEntry[]) =>
      entries.length ? `${Math.round(entries.reduce((total, item) => total + item.percent, 0) / entries.length)}%` : "—";
    return {
      today: averageFor(history.filter((item) => item.date.slice(0, 10) === todayKey)),
      week: averageFor(history.filter((item) => item.date.slice(0, 10) >= weekStartKey)),
    };
  }, [history]);
  const streakDays = useMemo(() => {
    const activeDays = new Set(history.map((item) => item.date.slice(0, 10)));
    const cursor = new Date();
    cursor.setUTCHours(0, 0, 0, 0);
    if (!activeDays.has(getUtcDateKey(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
    let streak = 0;
    while (activeDays.has(getUtcDateKey(cursor))) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return streak;
  }, [history]);
  const topicProgressStats = useMemo(() => {
    const passed = availableTopics.filter((topic) => {
      const progress = topicProgress[topic.file.replace(/\.json$/, "")];
      return progress?.status === "completed" && (progress.percent ?? 0) >= EXAM_PASS_PERCENT;
    }).length;
    const notStarted = availableTopics.filter((topic) => !topicProgress[topic.file.replace(/\.json$/, "")]?.status).length;
    return { passed, notStarted };
  }, [availableTopics, topicProgress]);
  const resultStats = useMemo(() => {
    const totalQuestions = history.reduce((total, item) => total + item.total, 0);
    const totalCorrect = history.reduce((total, item) => total + item.correct, 0);
    const exams = history.filter((item) => item.mode === "random" || !item.mode);
    const passedExams = exams.filter((item) => item.passed ?? item.percent >= EXAM_PASS_PERCENT).length;
    return {
      totalQuestions,
      totalCorrect,
      passedExams,
      failedExams: exams.length - passedExams,
      totalErrors: totalQuestions - totalCorrect,
    };
  }, [history]);
  const weeklyStats = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setHours(12, 0, 0, 0);
      date.setDate(today.getDate() - (6 - index));
      const dayHistory = history.filter((item) => getLocalDateKey(new Date(item.date)) === getLocalDateKey(date));
      const topic = dayHistory.filter((item) => item.mode === "topic").length;
      const ticketsCount = dayHistory.filter((item) => item.mode === "ticket").length;
      const examsCount = dayHistory.filter((item) => item.mode === "random" || !item.mode).length;
      return {
        date,
        topic,
        tickets: ticketsCount,
        exams: examsCount,
        total: dayHistory.length,
        failed: dayHistory.filter(
          (item) => (item.mode === "random" || !item.mode) && !(item.passed ?? item.percent >= EXAM_PASS_PERCENT),
        ).length,
      };
    });
  }, [history]);
  const weeklyMaximum = Math.max(1, ...weeklyStats.map((item) => item.total));

  return { homeAverages, streakDays, topicProgressStats, resultStats, weeklyStats, weeklyMaximum };
}
