import type { AnswerMode, Question, TestMode } from "../types";
import type { QuizTimerState } from "../hooks/useQuizTimer";
import { QuestionImage } from "./QuestionImage";
import { QuizTimer } from "./QuizTimer";
import { INSTRUCTOR_MODE_CONFIG } from "../../../available-topics.js";

interface Props {
  selectedMode: TestMode;
  selectedInstructorMode: boolean;
  leaveToHome: () => void;
  returnToTopics: () => void;
  returnToCurrentList: () => void;
  timerStartedAt: number | null;
  timer: QuizTimerState;
  questions: Question[];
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
  previousQuestion: () => void;
}

export function QuizPage({
  selectedMode, selectedInstructorMode, leaveToHome, returnToTopics, returnToCurrentList, timerStartedAt, timer, questions,
  currentIndex, goToQuestion, currentQuestion, savedQuestions, toggleSavedQuestion, onReport,
  answerQuestion, showCorrectAnswer, answerMode, recordAnswer, nextQuestion, previousQuestion,
}: Props) {
  const isAnswered = currentQuestion.userAnswer !== undefined;
  const hasSelectedAnswer = isAnswered || currentQuestion.pendingAnswer !== undefined;
  const isLastQuestion = currentIndex === questions.length - 1;
  return (
    <section className="client-quiz">
      <header className="client-quiz-header">
        <button className="client-quiz-brand" type="button" onClick={leaveToHome} aria-label="Roadwise — головна">
          {/* <img src="/images/logo-wide.svg" alt="Roadwise" /> */}
          <img src="images/logo-compact.svg" width="60" height="60" alt="" />

        </button>
        {selectedMode !== "random" && (
          <button
            className="client-quiz-list-button"
            type="button"
            onClick={selectedMode === "topic" ? returnToTopics : returnToCurrentList}
          >
            {selectedMode === "topic" ? "Список тем" :
              selectedMode === "ticket" ? "Список білетів" :
                selectedMode === "saved" ? "Збережені питання" : "Помилки"}
          </button>
        )}
        <div className="client-quiz-header-status">
          {["random", "ticket"].includes(selectedMode) && timerStartedAt !== null && (
            <QuizTimer
              startedAt={timerStartedAt}
              now={timer.now}
              durationMs={selectedInstructorMode ? INSTRUCTOR_MODE_CONFIG.durationMs : undefined}
              hidden={timer.hidden}
              onToggleVisibility={timer.toggleVisibility}
            />
          )}
          <span className="client-quiz-question-count" aria-live="polite">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>
      </header>
      <nav className="client-question-nav" aria-label="Навігація питаннями">
        {questions.map((question, index) => {
          const isCorrect = question.userAnswer === question.correctAnswer;
          const answered = question.userAnswer !== undefined;
          return (
            <button
              className={`${index === currentIndex ? "is-current" : ""}${answered ? (isCorrect ? " is-correct" : " is-wrong") : ""}`}
              type="button"
              key={question.id}
              onClick={() => goToQuestion(index)}
              aria-current={index === currentIndex ? "step" : undefined}
              aria-label={`Питання ${index + 1}${answered ? (isCorrect ? ", правильно" : ", помилка") : ""}`}
            >
              {index + 1}
            </button>
          );
        })}
      </nav>
      <article className="client-question-card">
        <div className="client-question-card__question">
          <div className="client-question-label">
            {/* <span>Питання {currentIndex + 1}</span> */}
            <span>{currentQuestion.topic}</span>
            <span>{currentQuestion.id}</span>
          </div>
          <h1>{currentQuestion.question}</h1>
          {currentQuestion.image && <QuestionImage key={currentQuestion.id} question={currentQuestion} />}
        </div>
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
                <span>{index + 1}</span>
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
        {answerMode === "check" && currentQuestion.userAnswer === undefined && (
          <div className="client-quiz-actions">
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
          </div>
        )}
        <div className="client-question-tools">
          <button
            className={`client-save-question${savedQuestions.some((question) => question.id === currentQuestion.id) ? " is-saved" : ""}`}
            type="button"
            aria-pressed={savedQuestions.some((question) => question.id === currentQuestion.id)}
            onClick={() => toggleSavedQuestion(currentQuestion)}
          >
            {savedQuestions.some((question) => question.id === currentQuestion.id) ? "✓ Збережено" : "☆ Зберегти"}
          </button>
          <button className="client-text-button client-report-question" type="button" onClick={onReport}>
            Помилка в питанні?
          </button>
        </div>
      </article>
      {hasSelectedAnswer && (
        <footer className="client-quiz-footer">
          <div className="client-quiz-footer-inner">
            <button
              className="client-quiz-step-button client-quiz-previous"
              type="button"
              onClick={previousQuestion}
              disabled={currentIndex === 0}
            >
              ← Попереднє
            </button>
            <button className="client-quiz-step-button client-quiz-next" type="button" onClick={nextQuestion} disabled={!isAnswered}>
              {isLastQuestion ? "Завершити тест" : "Наступне →"}
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
