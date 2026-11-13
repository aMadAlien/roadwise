import type { AnswerMode, Question, TestMode } from "../types";
import { QuestionImage } from "./QuestionImage";

interface Props {
  selectedMode: TestMode;
  returnToTopics: () => void;
  returnToCurrentList: () => void;
  modeLabel: string;
  timerStartedAt: number | null;
  timerHidden: boolean;
  toggleTimerVisibility: () => void;
  formatDuration: (durationMs: number) => string;
  timerNow: number;
  answeredCount: number;
  questions: Question[];
  incorrectCount: number;
  currentIndex: number;
  goToQuestion: (index: number) => void;
  currentQuestion: Question;
  savedQuestions: Question[];
  toggleSavedQuestion: (question: Question) => void;
  onReport: () => void;
  answerQuestion: (index: number) => void;
  showCorrectAnswer: () => void;
  answerMode: AnswerMode;
  recordAnswer: (index: number) => void;
  nextQuestion: () => void;
}

export function QuizPage({
  selectedMode, returnToTopics, returnToCurrentList, modeLabel, timerStartedAt, timerHidden,
  toggleTimerVisibility, formatDuration, timerNow, answeredCount, questions, incorrectCount,
  currentIndex, goToQuestion, currentQuestion, savedQuestions, toggleSavedQuestion, onReport,
  answerQuestion, showCorrectAnswer, answerMode, recordAnswer, nextQuestion,
}: Props) {
  return (
    <section className="client-quiz">
      <div className="client-quiz-header">
        <button className="client-back-link" type="button" onClick={selectedMode === "topic" ? returnToTopics : returnToCurrentList}>
          {selectedMode === "topic" ? "← Список тем" : selectedMode === "ticket" ? "← Список білетів" : selectedMode === "saved" ? "← Збережені питання" : "← Головна"}
        </button>
        <span>{modeLabel}</span>
        {["random", "ticket"].includes(selectedMode) && timerStartedAt !== null && (
          <button className={`client-quiz-timer${timerHidden ? " is-hidden" : ""}`} type="button" aria-pressed={timerHidden} aria-label={timerHidden ? "Показати таймер" : "Приховати таймер"} onClick={toggleTimerVisibility}>
            <span aria-hidden="true">◷</span>
            {timerHidden ? "Час приховано" : formatDuration(timerNow - timerStartedAt)}
          </button>
        )}
      </div>
      <div className="client-quiz-progress">
        <div className="client-progress-track">
          <span style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
        <div className="client-quiz-meta">
          <span>Помилки: {incorrectCount} / Відповіді: {answeredCount} / {questions.length}</span>
          <span>Питання {currentIndex + 1} з {questions.length}</span>
        </div>
      </div>
      <div className="client-question-nav" aria-label="Навігація питаннями">
        {questions.map((question, index) => {
          const isCorrect = question.userAnswer === question.correctAnswer;
          const answered = question.userAnswer !== undefined;
          return (
            <button
              className={`${index === currentIndex ? "is-current" : ""}${answered ? (isCorrect ? " is-correct" : " is-wrong") : ""}`}
              type="button"
              key={question.id}
              onClick={() => goToQuestion(index)}
              aria-label={`Питання ${index + 1}${answered ? (isCorrect ? ", правильно" : ", помилка") : ""}`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
      <article className="client-question-card">
        <div className="client-question-label">
          <span>{currentQuestion.topic}</span>
          <span>{currentQuestion.id}</span>
        </div>
        <h1>{currentQuestion.question}</h1>
        {currentQuestion.image && <QuestionImage key={currentQuestion.id} question={currentQuestion} />}
        <button
          className={`client-save-question${savedQuestions.some((question) => question.id === currentQuestion.id) ? " is-saved" : ""}`}
          type="button"
          aria-pressed={savedQuestions.some((question) => question.id === currentQuestion.id)}
          onClick={() => toggleSavedQuestion(currentQuestion)}
        >
          {savedQuestions.some((question) => question.id === currentQuestion.id) ? "✓ Збережено" : "☆ Зберегти питання"}
        </button>
        <button className="client-text-button client-report-question" type="button" onClick={onReport}>
          Повідомити про помилку в питанні
        </button>
        <div className="client-answers">
          {currentQuestion.answers.map((answer, index) => {
            const answered = currentQuestion.userAnswer !== undefined;
            const selectedAnswer = answered ? currentQuestion.userAnswer : currentQuestion.pendingAnswer;
            const selected = selectedAnswer === index;
            const isCorrectAnswer = index === currentQuestion.correctAnswer;
            const showCorrect = answered && currentQuestion.showCorrectAnswer && isCorrectAnswer;
            const answerState = answered
              ? selected ? (isCorrectAnswer ? "is-correct" : "is-wrong") : showCorrect ? "is-correct is-revealed" : ""
              : selected ? "is-selected" : "";
            return (
              <button
                className={`client-answer ${answerState}`}
                type="button"
                key={`${currentQuestion.id}-${index}`}
                disabled={answered}
                aria-pressed={selected}
                onClick={() => answerQuestion(index)}
              >
                <span>{String.fromCharCode(65 + index)}</span>
                <span>{answer}</span>
              </button>
            );
          })}
        </div>
        {currentQuestion.userAnswer !== undefined &&
          currentQuestion.userAnswer !== currentQuestion.correctAnswer &&
          !currentQuestion.showCorrectAnswer && (
            <button className="client-text-button client-correct-answer" type="button" onClick={showCorrectAnswer}>
              Показати правильну відповідь
            </button>
          )}
        <div className="client-quiz-actions">
          {answerMode === "check" && currentQuestion.userAnswer === undefined && (
            <button
              className="client-primary"
              type="button"
              disabled={currentQuestion.pendingAnswer === undefined}
              onClick={() => {
                if (currentQuestion.pendingAnswer !== undefined) recordAnswer(currentQuestion.pendingAnswer);
              }}
            >
              Перевірити відповідь
            </button>
          )}
          {currentQuestion.userAnswer !== undefined && (
            <button className="client-primary" type="button" onClick={nextQuestion}>
              {currentIndex === questions.length - 1 ? "Завершити тест" : "Наступне питання"} <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </article>
    </section>
  );
}
