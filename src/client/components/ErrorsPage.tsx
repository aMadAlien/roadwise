import type { Question } from "../types";
import { QuestionImage } from "./QuestionImage";

interface Props {
  onHome: () => void;
  onStart: () => void;
  errorsCount: number;
  loading: boolean;
  questions: Question[];
}

export function ErrorsPage({ onHome, onStart, errorsCount, loading, questions }: Props) {
  return (
    <section className="client-section client-topics-page">
      <button className="client-back-link" type="button" onClick={onHome}>← Головна</button>
      <p className="client-eyebrow">Повторення</p>
      <h1>Мої помилки</h1>
      <p className="client-lead">{errorsCount} питань для повторення.</p>
      {errorsCount > 0 && (
        <button className="client-primary client-errors-start" type="button" onClick={onStart}>
          Почати повторення <span aria-hidden="true">→</span>
        </button>
      )}
      {loading ? (
        <p className="client-loading" role="status">Завантажуємо питання для повторення…</p>
      ) : questions.length ? (
        <div className="client-error-list">
          {questions.map((question) => (
            <article className="client-error-item" key={question.id}>
              <p className="client-eyebrow">{question.topic} · {question.id}</p>
              <h2>{question.question}</h2>
              {question.image && <QuestionImage key={question.id} question={question} loading="lazy" />}
              <ol className="client-saved-answers" type="A">
                {question.answers.map((answer, index) => (
                  <li className={index === question.correctAnswer ? "is-correct" : ""} key={`${question.id}-${index}`}>{answer}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      ) : (
        <div className="client-empty-state">
          <h2>Помилок немає</h2>
          <p>Тут з’являться питання, у яких ти помилишся.</p>
        </div>
      )}
    </section>
  );
}
