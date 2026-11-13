import { targetedSurveyQuestions, type useTargetedSurvey } from "../hooks/useTargetedSurvey";

export function TargetedSurveyModal({ survey }: { survey: ReturnType<typeof useTargetedSurvey> }) {
  const { surveyOpen, setSurveyOpen, surveyIndex, surveyAnswer, setSurveyAnswer, surveyOtherAnswer,
    setSurveyOtherAnswer, surveyStatus, surveySending, closeTargetedSurvey, submitTargetedSurveyAnswer } = survey;
  if (!surveyOpen) return null;
  return (
  <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget && !surveySending) closeTargetedSurvey(); }}>
    <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="targeted-survey-title">
      {surveyIndex >= targetedSurveyQuestions.length ? (
        <>
          <p className="client-eyebrow">Дякуємо за чесність</p>
          <h2 id="targeted-survey-title">Тепер знаємо, куди їхати далі</h2>
          <p>Твої відповіді вже допомагають зробити Roadwise кращим.</p>
          <div className="client-modal-actions"><button className="client-primary" type="button" onClick={() => setSurveyOpen(false)}>Готово</button></div>
        </>
      ) : (() => {
        const question = targetedSurveyQuestions[surveyIndex];
        return (
          <>
            <p className="client-eyebrow">Питання {surveyIndex + 1} з {targetedSurveyQuestions.length}</p>
            <h2 id="targeted-survey-title">{question.title}</h2>
            <form className="client-survey-form" onSubmit={(event) => void submitTargetedSurveyAnswer(event)}>
              {question.type === "slider" ? (
                <div className="client-survey-slider">
                  <strong>{surveyAnswer || "5"}</strong>
                  <input type="range" min="0" max="10" step="1" value={surveyAnswer || "5"} aria-label="Оцінка від 0 до 10" onChange={(event) => setSurveyAnswer(event.target.value)} />
                  <div><span>Зовсім ні</span><span>Точно так</span></div>
                </div>
              ) : (
                <div className={question.type === "stars" ? "client-survey-options is-stars" : "client-survey-options"}>
                  {question.options.map((option) => (
                    <button
                      className={surveyAnswer === option ? "is-selected" : ""}
                      type="button"
                      key={option}
                      aria-pressed={surveyAnswer === option}
                      onClick={() => setSurveyAnswer(option)}
                    >
                      {question.type === "stars" ? "★" : option}
                    </button>
                  ))}
                  {question.type === "choice-other" && (
                    <button className={surveyAnswer === "Інше" ? "is-selected" : ""} type="button" aria-pressed={surveyAnswer === "Інше"} onClick={() => setSurveyAnswer("Інше")}>Інше</button>
                  )}
                </div>
              )}
              {question.type === "choice-other" && surveyAnswer === "Інше" && (
                <textarea rows={3} maxLength={1000} value={surveyOtherAnswer} onChange={(event) => setSurveyOtherAnswer(event.target.value)} aria-label="Уточни, будь ласка" placeholder="Твій варіант" />
              )}
              {surveyStatus && <p className="client-form-status is-error" role="status">{surveyStatus}</p>}
              <div className="client-modal-actions">
                <button className="client-primary" type="submit" disabled={surveySending || (question.type !== "slider" && !surveyAnswer) || (question.type === "choice-other" && surveyAnswer === "Інше" && !surveyOtherAnswer.trim())}>
                  {surveySending ? "Надсилаємо…" : "Надіслати відповідь"}
                </button>
                <button className="client-text-button" type="button" disabled={surveySending} onClick={closeTargetedSurvey}>Закрити</button>
              </div>
            </form>
          </>
        );
      })()}
    </section>
  </div>
  );
}
