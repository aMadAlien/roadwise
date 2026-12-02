import type { Dispatch, SetStateAction } from "react";
import type { useStatistics } from "../hooks/useStatistics";
import { getLocalDateKey } from "../quiz";
import type { HistoryEntry, View } from "../types";

interface Props extends Pick<ReturnType<typeof useStatistics>, "resultStats" | "weeklyStats" | "weeklyMaximum"> {
  setView: Dispatch<SetStateAction<View>>;
  history: HistoryEntry[];
  requestMode: (mode: "random" | "mistakes") => void;
  errors: string[];
}

export function StatisticsPage({ setView, history, requestMode, resultStats, errors, weeklyStats, weeklyMaximum }: Props) {
  return (
    <section className="client-section client-topics-page">
      <button className="client-back-link" type="button" onClick={() => setView("home")}>← Головна</button>
      <p className="client-eyebrow">Аналітика</p>
      <h1>Твоя статистика</h1>
      {history.length === 0 ? (
        <div className="client-empty-state">
          <h2>Ще немає завершених тестів</h2>
          <p>Пройди перший тест, щоб побачити статистику.</p>
          <button className="client-primary" type="button" onClick={() => requestMode("random")}>Почати тест <span aria-hidden="true">→</span></button>
        </div>
      ) : (
        <>
          <p className="client-lead">Пройдено {history.length} тестів. Результати збережено на цьому пристрої.</p>
          <div className="client-results-stats">
            <article><span>Всього тестів пройдено</span><strong>{history.length}</strong></article>
            <article><span>Всього питань</span><strong>{resultStats.totalQuestions}</strong></article>
            <article><span>Правильних відповідей</span><strong>{resultStats.totalCorrect}</strong></article>
            <article><span>Іспитів складено / не складено</span><strong>{resultStats.passedExams} / {resultStats.failedExams}</strong></article>
            <article><span>Помилок у тестах за весь час</span><strong>{resultStats.totalErrors}</strong></article>
            <article><span>Питань для повторення наразі</span><strong>{errors.length}</strong></article>
          </div>
          <section className="client-weekly-stats" aria-labelledby="weekly-stats-title">
            <p className="client-eyebrow">Останні 7 днів</p>
            <h2 id="weekly-stats-title">Ритм підготовки</h2>
            <div className="client-chart-legend">
              <span><i className="is-topic" />За темами</span>
              <span><i className="is-ticket" />Білети</span>
              <span><i className="is-exam" />Іспити</span>
              <span><i className="is-total" />Усього</span>
              <span><i className="is-failed" />Не складено</span>
            </div>
            <div className="client-weekly-chart" role="img" aria-label="Кількість пройдених тестів за типом у кожен день за останні сім днів">
              {weeklyStats.map((day) => {
                const label = new Intl.DateTimeFormat("uk-UA", { weekday: "short", day: "numeric", month: "short" }).format(day.date);
                const bars = [
                  ["topic", day.topic],
                  ["ticket", day.tickets],
                  ["exam", day.exams],
                  ["total", day.total],
                  ["failed", day.failed],
                ] as const;
                return (
                  <div className="client-chart-day" key={getLocalDateKey(day.date)} aria-label={`${label}: ${day.total} тестів, ${day.failed} іспитів не складено`}>
                    <div className="client-chart-bars">
                      {bars.map(([kind, count]) => (
                        <span
                          className={`is-${kind}`}
                          key={kind}
                          title={`${kind}: ${count}`}
                          style={{ height: `${Math.max(count ? 8 : 2, count / weeklyMaximum * 100)}%` }}
                        />
                      ))}
                    </div>
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
