import type { Dispatch, SetStateAction } from "react";
import type { useStatistics } from "../hooks/useStatistics";
import type { HistoryEntry, Question, SavedTopicTest, TopicEntry, View } from "../types";
import { ResumeTestNotice } from "./Notices";

interface Props extends Pick<ReturnType<typeof useStatistics>, "homeAverages" | "streakDays" | "topicProgressStats"> {
  setView: Dispatch<SetStateAction<View>>;
  interruptedTest: SavedTopicTest | null;
  resumeInterruptedTest: () => void;
  history: HistoryEntry[];
  average: number | null;
  loading: boolean;
  totalQuestions: number;
  availableTopics: TopicEntry[];
  requestMode: (mode: "random" | "mistakes") => void;
  instructorMode: boolean;
  errors: string[];
  savedQuestions: Question[];
  openTickets: () => Promise<void>;
  requestTopic: (topic: TopicEntry) => void;
}

export function HomePage({
  setView, interruptedTest, resumeInterruptedTest, history, average, homeAverages, loading,
  totalQuestions, availableTopics, streakDays, topicProgressStats, requestMode, errors,
  savedQuestions, openTickets, requestTopic, instructorMode,
}: Props) {
  return (
    <>
      {interruptedTest && <ResumeTestNotice test={interruptedTest} onResume={resumeInterruptedTest} />}
      <section className="client-hero">
        <div>
          <p className="client-eyebrow">Твій простір для підготовки</p>
          <h1>
            Тести ПДР
            <br />
            <em>України онлайн.</em>
          </h1>
          <p className="client-lead">
            Тренуйся за темами, проходь пробні іспити та закріплюй питання, у яких помилився.
          </p>
          <button className="client-primary" type="button" onClick={() => setView("topics")}>
            Обрати тему <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="client-hero-image">
          <img src="/images/hero-road.jpg" alt="" />
        </div>
      </section>

      <section className="client-stats" aria-label="Статистика">
        <article>
          <span>Пройдено тестів</span>
          <strong>{history.length}</strong>
          <small>Збережено на цьому пристрої</small>
        </article>
        <article>
          <span>Середній результат</span>
          <strong>{average === null ? "—" : `${average}%`}</strong>
          <div className="client-stat-submetrics">
            <span><strong>{homeAverages.week}</strong><small>7 днів</small></span>
            <span><strong>{homeAverages.today}</strong><small>сьогодні</small></span>
          </div>
        </article>
        <article>
          <span>Питань у базі</span>
          <strong>{loading ? "…" : totalQuestions.toLocaleString("uk-UA")}</strong>
          <small>{availableTopics.length} доступних тем</small>
        </article>
        <article>
          <span>Активна серія</span>
          <strong>{streakDays}</strong>
          <small>днів поспіль</small>
        </article>
        <article>
          <span>Прогрес тем</span>
          <strong>{topicProgressStats.passed}</strong>
          <small>тем із результатом 90%+</small>
          <small>{topicProgressStats.notStarted} ще не розпочато</small>
        </article>
      </section>

      <section className="client-section">
        <div className="client-section-heading">
          <div>
            <p className="client-eyebrow">Почати тренування</p>
            <h2>Обери формат</h2>
          </div>
          <span>01 / 03</span>
        </div>
        <div className="client-mode-grid">
          <button className="client-mode-card" type="button" onClick={() => setView("topics")}>
            <span className="client-mode-number">01</span>
            <strong>За темою</strong>
            <span>Зосередься на конкретному розділі</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card is-primary" type="button" onClick={() => requestMode("random")}>
            <span className="client-mode-number">02</span>
            <strong>Випадковий тест</strong>
            <span>{instructorMode ? "60 питань за 60 хвилин" : "20 питань, як на теоретичному іспиті"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card" type="button" onClick={() => requestMode("mistakes")}>
            <span className="client-mode-number">03</span>
            <strong>Мої помилки</strong>
            <span>{errors.length ? `${errors.length} питань для повторення` : "Поки помилок немає"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card" type="button" onClick={() => void openTickets()}>
            <span className="client-mode-number">04</span>
            <strong>Білети</strong>
            <span>{instructorMode ? "60 питань з усіх тем" : "Повні іспити по 19–20 питань"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card" type="button" onClick={() => setView("saved")}>
            <span className="client-mode-number">05</span>
            <strong>Збережені питання</strong>
            <span>{savedQuestions.length ? `${savedQuestions.length} питань у списку` : "Збирай питання для повторення"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      </section>

      <section className="client-section client-topic-preview">
        <div className="client-section-heading">
          <div>
            <p className="client-eyebrow">Структура бази</p>
            <h2>Теми</h2>
          </div>
          <button className="client-text-button" type="button" onClick={() => setView("topics")}>
            Усі теми <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="client-topic-list">
          {availableTopics.slice(0, 5).map((topic) => (
            <button className="client-topic-row" type="button" key={topic.file} onClick={() => requestTopic(topic)}>
              <span className="client-topic-dot" />
              <span>{topic.topic}</span>
              <small>{topic.count} питань</small>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
