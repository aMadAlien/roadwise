import type { Dispatch, SetStateAction } from "react";
import type { Question, TicketCategory, TestMode, TestResult, TopicEntry, View } from "../types";
import { QuestionImage } from "./QuestionImage";

const INSTRUCTOR_AD_URL: string = "";

interface Props {
  result: TestResult;
  selectedMode: TestMode;
  missedQuestions: Question[];
  questions: Question[];
  reviewingCompletedTopic: boolean;
  selectedTopic: TopicEntry | null;
  requestTopic: (topic: TopicEntry) => void;
  returnToTopics: () => void;
  requestMode: (mode: "random" | "mistakes") => void;
  selectedTicket: number | null;
  selectedCategory: TicketCategory | null;
  requestTicket: (category: TicketCategory, ticket: number) => void;
  errors: string[];
  savedQuestions: Question[];
  requestSavedTest: () => void;
  openTickets: (category?: TicketCategory) => Promise<void>;
  setView: Dispatch<SetStateAction<View>>;
  shareSending: boolean;
  shareTestResult: () => Promise<void>;
  shareStatus: string;
}

export function ResultPage({
  result, selectedMode, missedQuestions, questions, reviewingCompletedTopic, selectedTopic, requestTopic, returnToTopics, requestMode,
  selectedTicket, selectedCategory, requestTicket, errors, savedQuestions, requestSavedTest, openTickets, setView,
  shareSending, shareTestResult, shareStatus,
}: Props) {
  return (
    <section className="client-result">
      <p className="client-eyebrow">Результат тренування</p>
      <h1>{Math.round((result.correct / result.total) * 100)}%</h1>
      <h2>
        {result.passed
          ? selectedMode === "random" ? "Іспит складено!" : selectedMode === "ticket" ? "Білет складено!" : "Тему пройдено!"
          : selectedMode === "random" || selectedMode === "ticket" ? "Іспит не складено." : "Є над чим попрацювати."}
      </h2>
      <p className="my-1 text-sm">Правильних відповідей: {result.correct} з {result.total}.<br/> Результат збережено локально.</p>
      {result.durationMs !== null && (
        <p className="mt-1 mb-2 text-sm">Час складання: {`${String(Math.floor(result.durationMs / 60000)).padStart(2, "0")}:${String(Math.floor((result.durationMs % 60000) / 1000)).padStart(2, "0")}`}</p>
      )}
      <a className="client-instructor-ad" href={INSTRUCTOR_AD_URL} target="_blank" rel="noreferrer">
        <span className="client-instructor-ad-copy">
          {/* <span className="client-instructor-ad-label">Реклама</span> */}
          <strong>Уже визначився з інструктором чи ще шукаєш?</strong>
          <span>Якщо ти ще в пошуках — саме час познайомитися з інструктором, який допоможе зробити перші кроки до впевненого водіння.</span>
        </span>
        <span className="client-instructor-ad-action">Дізнатися більше
        </span>
        <span className="client-instructor-ad-hand" aria-hidden="true">
          <img src="https://img.icons8.com/3d-fluency/94/hand-cursor.png" alt="hand-cursor" />
        </span>
      </a>
      {reviewingCompletedTopic && (
        <section className="client-result-review" aria-labelledby="completed-review-title">
          <h3 id="completed-review-title">Відповіді на всі питання</h3>
          <div className="client-result-review-list">
            {questions.map((question, questionIndex) => (
              <article className="client-result-review-item" key={question.id}>
                <p className="client-eyebrow">Питання {questionIndex + 1} · {question.id}</p>
                <h4>{question.question}</h4>
                {question.image && <QuestionImage key={question.id} question={question} />}
                <ol className="client-completed-answers">
                  {question.answers.map((answer, index) => (
                    <li key={index} className={index === question.correctAnswer ? "is-correct" : index === question.userAnswer ? "is-wrong" : ""}>
                      {answer}{index === question.userAnswer ? " — твоя відповідь" : ""}{index === question.correctAnswer ? " — правильна відповідь" : ""}
                    </li>
                  ))}
                </ol>
                {question.userAnswer === undefined && <p className="client-result-review-answer is-wrong">Без відповіді</p>}
              </article>
            ))}
          </div>
        </section>
      )}
      {!reviewingCompletedTopic && missedQuestions.length > 0 && (
        <section className="client-result-review" aria-labelledby="result-review-title">
          <p className="client-eyebrow">Робота над помилками</p>
          <h3 id="result-review-title">Питання для повторення · {missedQuestions.length}</h3>
          <div className="client-result-review-list">
            {missedQuestions.map((question) => (
              <article className="client-result-review-item" key={question.id}>
                <p className="client-eyebrow">{question.topic} · {question.id}</p>
                <h4>{question.question}</h4>
                {question.image && <QuestionImage key={question.id} question={question} />}
                <p className="client-result-review-answer is-wrong">
                  Твоя відповідь: {question.userAnswer === undefined ? "Без відповіді" : question.answers[question.userAnswer] ?? "Невідомий варіант"}
                </p>
                <p className="client-result-review-answer is-correct">
                  Правильна відповідь: {question.correctAnswer === null ? "не визначена" : question.answers[question.correctAnswer] ?? "не знайдена"}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}
      <div className="client-result-actions">
        {selectedMode === "topic" && selectedTopic && (
          <>
            {!reviewingCompletedTopic && <button className="client-primary" type="button" onClick={() => requestTopic(selectedTopic)}>
              Переглянути тест <span aria-hidden="true">→</span>
            </button>}
            <button className="client-secondary" type="button" onClick={returnToTopics}>До списку тем</button>
          </>
        )}
        {selectedMode === "random" && <button className="client-primary" type="button" onClick={() => requestMode("random")}>Ще один іспит <span aria-hidden="true">↻</span></button>}
        {selectedMode === "ticket" && selectedTicket !== null && selectedCategory && <button className="client-primary" type="button" onClick={() => requestTicket(selectedCategory, selectedTicket)}>Пройти білет ще раз <span aria-hidden="true">↻</span></button>}
        {selectedMode === "mistakes" && errors.length > 0 && <button className="client-primary" type="button" onClick={() => requestMode("mistakes")}>Повторити помилки <span aria-hidden="true">↻</span></button>}
        {selectedMode === "saved" && savedQuestions.length > 0 && <button className="client-primary" type="button" onClick={requestSavedTest}>Повторити збережені <span aria-hidden="true">↻</span></button>}
        {selectedMode === "ticket" && <button className="client-secondary" type="button" onClick={() => void openTickets(selectedCategory ?? undefined)}>До білетів</button>}
        {selectedMode === "saved" && <button className="client-secondary" type="button" onClick={() => setView("saved")}>До збережених</button>}
        <button className="client-secondary" type="button" onClick={() => setView("home")}>На головну</button>
      </div>
      <button className="client-secondary client-share-result" type="button" disabled={shareSending} onClick={() => void shareTestResult()}>
        {shareSending ? "Готуємо картку…" : "Поділитися результатом"}
      </button>
      {shareStatus && <p className="client-form-status" role="status">{shareStatus}</p>}
    </section>
  );
}
