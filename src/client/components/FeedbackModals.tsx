import type { FormEvent } from "react";
import type { Question } from "../types";

interface ReportQuestionModalProps {
  question: Question;
  message: string;
  status: string;
  sending: boolean;
  onMessageChange: (message: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function ReportQuestionModal({ question, message, status, sending, onMessageChange, onSubmit, onClose }: ReportQuestionModalProps) {
  return (
    <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget && !sending) onClose(); }}>
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="report-question-title">
        <p className="client-eyebrow">Зворотний зв’язок</p>
        <h2 id="report-question-title">Що не так із питанням?</h2>
        <p className="client-reported-question"><strong>{question.id}</strong> · {question.question}</p>
        <form className="client-feedback-form" onSubmit={onSubmit}>
          <label htmlFor="client-report-message">Опишіть помилку</label>
          <textarea id="client-report-message" rows={4} maxLength={1000} required value={message} onChange={(event) => onMessageChange(event.target.value)} placeholder="Наприклад: правильна відповідь не збігається з ПДР" />
          <button className="client-primary" type="submit" disabled={sending || !message.trim()}>{sending ? "Надсилаємо…" : "Надіслати повідомлення"} <span aria-hidden="true">→</span></button>
          {status && <p className={`client-form-status${status.startsWith("Дякуємо") ? " is-success" : sending ? "" : " is-error"}`} role="status">{status}</p>}
          <button className="client-text-button" type="button" disabled={sending} onClick={onClose}>Закрити</button>
        </form>
      </section>
    </div>
  );
}

interface RatingModalProps {
  rating: number;
  status: string;
  onRatingChange: (rating: number) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export function RatingModal({ rating, status, onRatingChange, onConfirm, onClose }: RatingModalProps) {
  return (
    <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="rating-title">
        <p className="client-eyebrow">Roadwise розвивається</p>
        <h2 id="rating-title">Як тобі тут?</h2>
        <p>Ми наповнюємо базу, розширюємо функціонал і швидко виправляємо помилки. Твоя оцінка допоможе зрозуміти, чи рухаємось у правильному напрямку.</p>
        <div className="client-rating-stars" role="radiogroup" aria-label="Оцінка від 1 до 5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button className={value <= rating ? "is-selected" : ""} type="button" role="radio" aria-checked={value === rating} aria-label={`${value} з 5`} key={value} onClick={() => onRatingChange(value)}>★</button>
          ))}
        </div>
        <p className={`client-form-status${status.startsWith("Дякуємо") ? " is-success" : " is-error"}`} role="status">{status || (rating ? `Обрано: ${rating} з 5` : "Обери оцінку від 1 до 5")}</p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" disabled={!rating} onClick={onConfirm}>Підтвердити</button>
          <button className="client-text-button" type="button" onClick={onClose}>Закрити</button>
        </div>
      </section>
    </div>
  );
}

export function BugReportThanksModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="bug-report-thanks-title" aria-describedby="bug-report-thanks-description">
        <p className="client-eyebrow">Дякуємо за уважність</p>
        <h2 id="bug-report-thanks-title">Дякуємо за твоє повідомлення про помилку!</h2>
        <p id="bug-report-thanks-description">Ми вже виправили її. Твоя допомога робить Roadwise кращим.</p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" onClick={onClose}>Зрозуміло</button>
        </div>
      </section>
    </div>
  );
}
