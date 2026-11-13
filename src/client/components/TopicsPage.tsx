import type { Dispatch, SetStateAction } from "react";
import { isTopicAvailable } from "../quiz";
import type { TopicEntry, TopicProgress, View } from "../types";

interface Props {
  setView: Dispatch<SetStateAction<View>>;
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  loading: boolean;
  visibleTopics: TopicEntry[];
  topicProgress: Record<string, TopicProgress>;
  lastOpenedTopic: string;
  loadingTopic: boolean;
  requestTopic: (topic: TopicEntry) => void;
}

export function TopicsPage({ setView, search, setSearch, loading, visibleTopics, topicProgress, lastOpenedTopic, loadingTopic, requestTopic }: Props) {
  return (
    <section className="client-section client-topics-page">
      <button className="client-back-link" type="button" onClick={() => setView("home")}>
        ← Головна
      </button>
      <p className="client-eyebrow">Почати тренування</p>
      <h1>Обери тему</h1>
      <p className="client-lead">У темі потрібно відповісти на всі питання. Результат збережеться на цьому пристрої.</p>
      <label className="client-search">
        <span className="sr-only">Пошук тем</span>
        <input
          type="search"
          placeholder="Знайти тему…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {loading ? (
        <p className="client-loading" role="status">Завантажуємо теми…</p>
      ) : (
        <div className="client-topic-grid">
          {visibleTopics.map((topic) => {
            const available = isTopicAvailable(topic);
            const topicId = topic.file.replace(/\.json$/, "");
            const progress = topicProgress[topicId];
            const completed = progress?.status === "completed";
            return (
              <button
                className={`client-topic-card${available ? "" : " is-unavailable"}${completed ? " is-completed" : ""}${progress?.status === "started" ? " is-started" : ""}${lastOpenedTopic === topic.topic ? " is-last-opened" : ""}`}
                type="button"
                key={topic.file}
                disabled={!available || loadingTopic}
                onClick={() => requestTopic(topic)}
              >
                <span className="client-topic-card-title">{topic.topic}</span>
                <span className="client-topic-card-meta">
                  {available ? `${topic.count} питань` : "У розробці"}
                  {completed ? ` · ${progress.percent}% завершено` : progress?.status === "started" ? " · Розпочато" : ""}
                  {lastOpenedTopic === topic.topic && " · Остання відкрита"}
                </span>
                <span className="client-topic-card-arrow" aria-hidden="true">{available ? "↗" : "🔒"}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
