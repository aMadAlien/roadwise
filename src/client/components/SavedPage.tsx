import type { Dispatch, SetStateAction } from "react";
import { QuestionImage } from "./QuestionImage";
import type { Question, View } from "../types";
import Button from "../elements/Button";

interface Props {
  setView: Dispatch<SetStateAction<View>>;
  savedQuestions: Question[];
  requestSavedTest: () => void;
  setConfirmClearSaved: Dispatch<SetStateAction<boolean>>;
  expandedSavedId: string | null;
  setExpandedSavedId: Dispatch<SetStateAction<string | null>>;
  removeSavedQuestion: (id: string) => void;
}

export function SavedPage({ setView, savedQuestions, requestSavedTest, setConfirmClearSaved, expandedSavedId, setExpandedSavedId, removeSavedQuestion }: Props) {
  return (
    <section className="client-section client-topics-page">
      {/* <button className="client-back-link" type="button" onClick={() => setView("home")}>← Головна</button> */}
      <div className="client-saved-heading title__overlay">
        <div>
          <p className="client-eyebrow">Твоя добірка</p>
          <h1>Збережені питання</h1>
          <p className="client-lead">
            Тут зібрані всі питання, збережені для повторення. Їх можна переглядати, проходити за ними окремі тренувальні тести або видаляти по одному чи всі одразу після засвоєння матеріалу.
          </p>
        </div>
        {savedQuestions.length > 0 && (
          <div className="client-saved-actions">
            <Button type="button" onClick={requestSavedTest}>Почати тренування <span aria-hidden="true">→</span></Button>
            <Button mode="gray" type="button" onClick={() => setConfirmClearSaved(true)}>Очистити список</Button>
          </div>
        )}
      </div>
      {savedQuestions.length === 0 ? (
        <div className="client-empty-state">
          <h2>Поки немає збережених питань</h2>
          <p>Під час тесту натисни «Зберегти питання», щоб додати його сюди.</p>
          <button className="client-secondary" type="button" onClick={() => setView("topics")}>Обрати тему</button>
        </div>
      ) : (
        <div className="client-saved-list">
          {savedQuestions.map((question) => {
            const expanded = expandedSavedId === question.id;
            return (
              <article className={`client-saved-item${expanded ? " is-open" : ""}`} key={question.id}>
                <button
                  className="client-saved-toggle"
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedSavedId(expanded ? null : question.id)}
                >
                  <span>
                    <small>{question.topic} · {question.id}</small>
                    <strong>{question.question}</strong>
                  </span>
                  <span aria-hidden="true">{expanded ? "−" : "+"}</span>
                </button>
                {expanded && (
                  <div className="client-saved-details">
                    {question.image && <QuestionImage key={question.id} question={question} loading="lazy" />}
                    <ol className="client-saved-answers" type="A">
                      {question.answers.map((answer, index) => (
                        <li className={index === question.correctAnswer ? "is-correct" : ""} key={`${question.id}-${index}`}>
                          {answer}
                        </li>
                      ))}
                    </ol>
                    <button className="client-text-button" type="button" onClick={() => removeSavedQuestion(question.id)}>Видалити зі збережених</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
