import type { AnswerMode, Question, TestMode } from "../types";
import type { QuizTimerState } from "../hooks/useQuizTimer";
import { QuestionImage } from "./QuestionImage";
import { QuizTimer } from "./QuizTimer";
import { INSTRUCTOR_MODE_CONFIG } from "../../../available-topics.js";
import Button from "../elements/Button.js";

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

  const showCorrectAnswerButton = currentQuestion.userAnswer !== undefined &&
    currentQuestion.userAnswer !== currentQuestion.correctAnswer &&
    !currentQuestion.showCorrectAnswer;
  return (
    <section className="client-quiz">
      <header className="client-quiz-header">
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>

          <button className="client-quiz-brand" type="button" onClick={leaveToHome} aria-label="Roadwise — головна">
            <img src="/images/logo-compact.svg" width="60" height="60" alt="" />

          </button>
          {selectedMode !== "random" && (
            <button
              className="client-quiz-list-button"
              type="button"
              onClick={selectedMode === "topic" ? returnToTopics : returnToCurrentList}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 20 20" aria-hidden="true" style={{ transform: "rotate(180deg)" }}>
                <path fill="currentColor" d="M18 9.804v1.392l-5.688 5.883l-1.436-1.39L14.93 11.5H1v-2h13.923l-4.047-4.165l1.434-1.394z" />
              </svg>
              {selectedMode === "topic" ? "Список тем" :
                selectedMode === "ticket" ? "Список білетів" :
                  selectedMode === "saved" ? "Збережені питання" : "Помилки"}
            </button>
          )}
        </div>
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
            <Button
              className={`${index === currentIndex ? "is-current" : ""}`}
              style={{ borderRadius: "100%", padding: "3px" }}
              mode={answered ? (isCorrect ? "green" : "red") : index === currentIndex ? "green-light" : "gray"}
              type="button"
              key={question.id}
              onClick={() => goToQuestion(index)}
              aria-current={index === currentIndex ? "step" : undefined}
              aria-label={`Питання ${index + 1}${answered ? (isCorrect ? ", правильно" : ", помилка") : ""}`}
            >
              {index + 1}
            </Button>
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
        <button className={`client-text-button client-correct-answer ${showCorrectAnswerButton ? "" : "is-hidden"}`} type="button" onClick={showCorrectAnswer}>
          <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" role="img" width="14px" height="14px" viewBox="0 0 32 32" style={{ color: "rgb(74, 85, 101)", opacity: 1, transform: "rotate(0deg)" }}><path fill="currentColor" d="M20 16a5 5 0 0 0 10 0a1 1 0 0 0-.105-.447l-3.999-7.997a1 1 0 0 0-.045-.081A1 1 0 0 0 25 7h-6.178A3.02 3.02 0 0 0 17 5.184V2h-2v3.184A3.02 3.02 0 0 0 13.178 7H7a1 1 0 0 0-.894.553l-4 8A1 1 0 0 0 2 16a5 5 0 0 0 10 0a1 1 0 0 0-.105-.447L8.618 9h4.56A3.02 3.02 0 0 0 15 10.815V28H6v2h20v-2h-9V10.816A3.02 3.02 0 0 0 18.822 9h4.56l-3.277 6.553A1 1 0 0 0 20 16M7 19a3 3 0 0 1-2.815-2h5.63A3 3 0 0 1 7 19m2.382-4H4.618L7 10.236ZM16 9a1 1 0 1 1 1-1a1 1 0 0 1-1 1m9 10a3 3 0 0 1-2.815-2h5.63A3 3 0 0 1 25 19m0-8.764L27.382 15h-4.764Z"></path></svg>
          Показати правильну відповідь
        </button>
        <div className="client-question-tools">
          <button
            className={`client-save-question${savedQuestions.some((question) => question.id === currentQuestion.id) ? " is-saved" : ""}`}
            type="button"
            aria-pressed={savedQuestions.some((question) => question.id === currentQuestion.id)}
            onClick={() => toggleSavedQuestion(currentQuestion)}
          >
            {savedQuestions.some((question) => question.id === currentQuestion.id) ? "✓ Збережено" :
              <><svg xmlns="http://www.w3.org/2000/svg" width="16px" height="16px" viewBox="0 0 24 24">
                <title>bookmark-linear</title>
                <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
                  d="M4 7.8c0-1.68 0-2.52.327-3.162a3 3 0 0 1 1.311-1.311C6.28 3 7.12 3 8.8 3h6.4c1.68 0 2.52 0 3.162.327a3 3 0 0 1 1.311 1.311C20 5.28 20 6.12 20 7.8V21l-8-4.5l-8 4.5z" />
              </svg> Зберегти</>
            }
          </button>
          <button className="client-text-button client-report-question" type="button" onClick={onReport}>
            <svg width="16" height="16" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <g filter="url(#filter0_i_2553_51)">
                <g clipPath="url(#clip0_2553_51)">
                  <path d="M12.2114 16.8783C12.2114 16.5569 12.0937 16.2854 11.8583 16.0638C11.6228 15.8421 11.3386 15.7313 11.0056 15.7313C10.6841 15.7313 10.4056 15.8421 10.1702 16.0638C9.9348 16.2854 9.81709 16.5569 9.81709 16.8783C9.81709 17.1997 9.9348 17.474 10.1702 17.7012C10.4056 17.9284 10.6841 18.042 11.0056 18.042C11.3386 18.042 11.6228 17.9284 11.8583 17.7012C12.0937 17.474 12.2114 17.1997 12.2114 16.8783Z" fill="white" />
                  <path d="M21.4359 20.5542C21.7983 20.2841 21.9795 19.8921 21.9795 19.3781C21.9795 19.0092 21.8609 18.6138 21.6237 18.1922L12.4916 2.28021C12.0831 1.55544 11.5824 1.19305 10.9894 1.19305C10.3964 1.19305 9.88246 1.55544 9.4476 2.28021L0.335287 18.1724C0.0980905 18.5809 -0.0205078 18.9828 -0.0205078 19.3781C-0.0205078 19.8789 0.160684 20.2676 0.523068 20.5444C0.885452 20.8211 1.3302 20.9594 1.8573 20.9594H20.1017C20.6288 20.9594 21.0735 20.8244 21.4359 20.5542ZM12.2114 16.8783C12.2114 16.5569 12.0937 16.2854 11.8583 16.0638C11.6228 15.8421 11.3386 15.7313 11.0056 15.7313C10.6841 15.7313 10.4056 15.8421 10.1702 16.0638C9.9348 16.2854 9.81709 16.5569 9.81709 16.8783C9.81709 17.1997 9.9348 17.474 10.1702 17.7012C10.4056 17.9284 10.6841 18.042 11.0056 18.042C11.3386 18.042 11.6228 17.9284 11.8583 17.7012C12.0937 17.474 12.2114 17.1997 12.2114 16.8783ZM11.8583 7.8125C12.0983 8.52797 12.2507 8.99383 12.2507 10.0313C12.2507 11.0687 12.0983 11.9541 11.8583 12.6875C11.63 13.3847 11.2849 13.5018 10.9696 13.5C10.6539 13.5018 10.3094 13.3853 10.081 12.6875C9.8409 11.9541 9.80908 11.0687 9.80908 10.0313C9.80908 8.99383 9.8409 8.52797 10.081 7.8125C10.321 7.09702 10.6417 7 10.9696 7C11.3092 7 11.6182 7.09702 11.8583 7.8125Z" fillRule="evenodd" clipRule="evenodd" fill="#F7BF4B" />
                  <path d="M12.2507 10.0313C12.2507 8.99383 12.0983 8.52797 11.8583 7.8125C11.6182 7.09702 11.3092 7 10.9696 7C10.6417 7 10.321 7.09702 10.081 7.8125C9.8409 8.52797 9.80908 8.99383 9.80908 10.0313C9.80908 11.0687 9.8409 11.9541 10.081 12.6875C10.3094 13.3853 10.6539 13.5018 10.9696 13.5C11.2849 13.5018 11.63 13.3847 11.8583 12.6875C12.0983 11.9541 12.2507 11.0687 12.2507 10.0313Z" fillRule="evenodd" clipRule="evenodd" fill="white" />
                </g>
              </g>
              <defs>
                <filter id="filter0_i_2553_51" x="0" y="0" width="22" height="23.8" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                  <feFlood floodOpacity="0" result="BackgroundImageFix" />
                  <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
                  <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha" />
                  <feOffset dy="2" />
                  <feGaussianBlur stdDeviation="0.9" />
                  <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
                  <feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 0.967195 0 0 0 0 0.901586 0 0 0 0.44 0" />
                  <feBlend mode="normal" in2="shape" result="effect1_innerShadow_2553_51" />
                </filter>
                <clipPath id="clip0_2553_51">
                  <rect width="22" height="22" fill="white" />
                </clipPath>
              </defs>
            </svg>
            <span>Помилка в питанні?</span>
          </button>
        </div>
      </article>
      {hasSelectedAnswer && (
        <footer className="client-quiz-footer">
          <div className="client-quiz-footer-inner">
            {answerMode === "check" && currentQuestion.userAnswer === undefined ? (
              <Button
                style={{ marginLeft: "auto" }}
                mode="gray"
                type="button"
                disabled={currentQuestion.pendingAnswer === undefined}
                onClick={() => {
                  if (currentQuestion.pendingAnswer !== undefined) recordAnswer(currentQuestion.pendingAnswer);
                }}
              >
                Перевірити відповідь
              </Button>
            ) : (
              <>
                <Button
                  className="client-quiz-footer-action"
                  type="button"
                  mode="gray"
                  onClick={previousQuestion}
                  disabled={currentIndex === 0}
                  style={{ display: "flex", alignItems: "center", gap: "14px" }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 20 20" aria-hidden="true" style={{ transform: "rotate(180deg)" }}>
                    <path fill="currentColor" d="M18 9.804v1.392l-5.688 5.883l-1.436-1.39L14.93 11.5H1v-2h13.923l-4.047-4.165l1.434-1.394z" />
                  </svg> Попереднє
                </Button>
                <Button
                  className="client-quiz-footer-action"
                  type="button"
                  mode="green"
                  onClick={nextQuestion}
                  disabled={!isAnswered}
                  style={{ display: "flex", alignItems: "center", gap: "14px" }}
                >
                  {isLastQuestion ? "Завершити тест" : <>Далі <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 20 20" aria-hidden="true">
                    <path fill="currentColor" d="M18 9.804v1.392l-5.688 5.883l-1.436-1.39L14.93 11.5H1v-2h13.923l-4.047-4.165l1.434-1.394z" />
                  </svg></>}
                </Button>
              </>
            )}
          </div>
        </footer>
      )}
    </section>
  );
}
