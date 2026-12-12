import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { EXAM_PASS_PERCENT, isTopicAvailable } from "../quiz";
import type { CompletedTopicTest, SavedTopicTest, TopicEntry, TopicProgress, View } from "../types";

interface Props {
  setView: Dispatch<SetStateAction<View>>;
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  loading: boolean;
  visibleTopics: TopicEntry[];
  topicProgress: Record<string, TopicProgress>;
  savedTopicTests: SavedTopicTest[];
  completedTopicTests: CompletedTopicTest[];
  loadingTopic: boolean;
  requestTopic: (topic: TopicEntry) => void;
  resetTopic: (topic: TopicEntry) => boolean;
}

export function TopicsPage({ setView, search, setSearch, loading, visibleTopics, topicProgress, savedTopicTests, completedTopicTests, loadingTopic, requestTopic, resetTopic }: Props) {
  const [resetTarget, setResetTarget] = useState<TopicEntry | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [resetError, setResetError] = useState(false);

  useEffect(() => {
    if (!resetTarget) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setResetTarget(null);
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [resetTarget]);

  return (
    <section className="client-section client-topics-page">
      {/* <button className="client-back-link" type="button" onClick={() => setView("home")}>
        ← Головна
      </button> */}
      <div className="title__overlay">
        <p className="client-eyebrow">Почати тренування</p>
        <h1>Обери тему</h1>
        <p className="client-lead">
          Проходь теми в будь-якому зручному порядку!<br />
          *Твій прогрес автоматично зберігається на цьому пристрої, доки ти самостійно його не скинеш.
        </p>

      </div>
        <div className="btn-standart btn-standart--green text-center cursor-default relative z-2">За кожну тему, складену правильно на 70% або більше, отримуй <em className="text-yellow-500 font-bold text-shadow-sm">+1 пряник</em>.</div>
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
            const saved = savedTopicTests.find((test) => test.topic === topic.topic);
            const answered = saved?.questions.filter((question) => question.userAnswer !== undefined).length ?? 0;
            const completedTest = completedTopicTests.find((test) => test.topic === topic.topic);
            const completed = !saved && (Boolean(completedTest) || progress?.status === "completed");
            const passed = completed ? completedTest?.result.passed ?? (typeof progress?.percent === "number" ? progress.percent >= EXAM_PASS_PERCENT : null) : null;
            const percent = saved ? answered / saved.questions.length * 100 : completed ? 100 : 0;
            const canReset = Boolean(saved || progress || completedTest);
            return (
              <article
                className={`client-topic-card${available ? "" : " is-unavailable"}${completed ? " is-completed" : ""}${passed === true ? " is-passed" : passed === false ? " is-failed" : ""}${progress?.status === "started" ? " is-started" : ""}`}
                key={topic.file}
              >
                <span className="client-topic-card-fill" style={{ width: `${percent}%` }} aria-hidden="true" />
                <button className="client-topic-card-main" type="button" disabled={!available || loadingTopic} onClick={() => requestTopic(topic)}>
                  <span className="client-topic-card-title">{topic.topic}</span>
                  <span className="client-topic-card-meta">
                    {available ? `${topic.count} питань` : "У розробці"}
                    {saved ? ` · ${answered}/${saved.questions.length} відповідей` : completed ? ` · ${passed === null ? "Завершено" : passed ? "Складено" : "Не складено"}${typeof progress?.percent === "number" ? ` · ${progress.percent}%` : ""}` : progress?.status === "started" ? " · Розпочато" : ""}
                  </span>
                </button>
                {available ? (
                  <button
                    className="client-topic-card-reset"
                    type="button"
                    disabled={!canReset || loadingTopic}
                    aria-label={`Скинути прогрес теми «${topic.topic}»`}
                    title="Скинути прогрес"
                    onClick={() => { setResetDone(false); setResetError(false); setResetTarget(topic); }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>
                ) : <span className="client-topic-card-lock" aria-hidden="true">🔒</span>}
              </article>
            );
          })}
        </div>
      )}
      {resetTarget && (
        <div className="client-modal-backdrop">
          <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="reset-topic-title" aria-describedby="reset-topic-description">
            <p className="client-eyebrow">{resetDone ? "Прогрес скинуто" : "Підтвердження дії"}</p>
            <h2 id="reset-topic-title">{resetDone ? "Почати тест заново?" : "Скинути прогрес теми?"}</h2>
            <p id="reset-topic-description">
              {resetDone
                ? `Тему «${resetTarget.topic}» можна пройти знову.`
                : `Відповіді та результат теми «${resetTarget.topic}» буде скинуто. Історія тестів і збережені помилки залишаться.`}
            </p>
            {resetError && <p role="alert">Не вдалося скинути прогрес теми. Спробуй ще раз.</p>}
            <div className="client-modal-actions">
              {resetDone ? (
                <>
                  <button className="client-primary" type="button" autoFocus onClick={() => { const topic = resetTarget; setResetTarget(null); requestTopic(topic); }}>Почати тест</button>
                  <button className="client-secondary" type="button" onClick={() => setResetTarget(null)}>Пізніше</button>
                </>
              ) : (
                <>
                  <button className="client-primary" type="button" onClick={() => { if (resetTopic(resetTarget)) { setResetError(false); setResetDone(true); } else setResetError(true); }}>Скинути прогрес</button>
                  <button className="client-secondary" type="button" autoFocus onClick={() => setResetTarget(null)}>Скасувати</button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
