import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { View } from "../types";

interface Props {
  setView: Dispatch<SetStateAction<View>>;
  submitFeedback: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  feedbackMessage: string;
  setFeedbackMessage: Dispatch<SetStateAction<string>>;
  feedbackContact: string;
  setFeedbackContact: Dispatch<SetStateAction<string>>;
  feedbackSending: boolean;
  feedbackStatus: string;
}

export function FeedbackPage({
  setView, submitFeedback, feedbackMessage, setFeedbackMessage, feedbackContact, setFeedbackContact,
  feedbackSending, feedbackStatus,
}: Props) {
  return (
    <section className="client-section client-topics-page mt-6">
      <div className="title__overlay title__overlay--1 -z-1">
        {/* <button className="client-back-link" type="button" onClick={() => setView("home")}>← Головна</button> */}
        <p className="client-eyebrow">Ми на зв’язку</p>
        <h1>Є питання, скарга чи пропозиція?</h1>
      <p className="client-lead">Напиши, що допоможе зробити Roadwise кращим. Можна залишитися анонімно або додати контакт для відповіді.</p>
      </div>
      <form className="client-feedback-form" onSubmit={(event) => void submitFeedback(event)}>
        <label htmlFor="client-feedback-message">Ваше повідомлення</label>
        <textarea id="client-feedback-message" rows={7} maxLength={2000} required value={feedbackMessage} onChange={(event) => setFeedbackMessage(event.target.value)} placeholder="Розкажіть, що трапилося або що варто покращити" />
        <label htmlFor="client-feedback-contact">Контакт для відповіді <span>необов’язково</span></label>
        <input id="client-feedback-contact" type="text" maxLength={200} value={feedbackContact} onChange={(event) => setFeedbackContact(event.target.value)} placeholder="Telegram, email або телефон" />
        <button className="client-primary" type="submit" disabled={feedbackSending || !feedbackMessage.trim()}>{feedbackSending ? "Надсилаємо…" : "Надіслати повідомлення"} <span aria-hidden="true">→</span></button>
        {feedbackStatus && <p className={`client-form-status${feedbackStatus.startsWith("Дякуємо") ? " is-success" : feedbackSending ? "" : " is-error"}`} role="status">{feedbackStatus}</p>}
      </form>
    </section>
  );
}
