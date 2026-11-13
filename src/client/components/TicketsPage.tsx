import type { Question, TicketProgress } from "../types";

interface Props {
  tickets: Question[][] | null;
  ticketProgress: Record<number, TicketProgress>;
  loading: boolean;
  onHome: () => void;
  onLoad: () => void;
  onSelect: (ticketNumber: number) => void;
}

export function TicketsPage({ tickets, ticketProgress, loading, onHome, onLoad, onSelect }: Props) {
  return (
    <section className="client-section client-topics-page">
      <button className="client-back-link" type="button" onClick={onHome}>← Головна</button>
      <p className="client-eyebrow">Підготовка до іспиту</p>
      <h1>Тести за білетами</h1>
      <p className="client-lead">Усі доступні питання розподілені між білетами. У кожному — 19–20 питань.</p>
      {tickets ? (
        <>
          <p className="client-ticket-summary">
            {tickets.length} білетів · {tickets.reduce((total, ticket) => total + ticket.length, 0).toLocaleString("uk-UA")} питань
          </p>
          <div className="client-ticket-grid">
            {tickets.map((ticket, index) => {
              const number = index + 1;
              const progress = ticketProgress[number];
              return (
                <button
                  className={`client-ticket-card${progress?.passed ? " is-passed" : progress ? " is-attempted" : ""}`}
                  type="button"
                  key={number}
                  disabled={loading}
                  onClick={() => onSelect(number)}
                >
                  <span className="client-ticket-number">{String(number).padStart(2, "0")}</span>
                  <span className="client-ticket-title">Білет {number}</span>
                  <span className="client-ticket-count">{ticket.length} питань</span>
                  {progress && (
                    <span className="client-ticket-status">
                      {progress.passed ? "✓ Складено" : "Не складено"} · {progress.mistakes} помилок
                    </span>
                  )}
                  <span className="client-ticket-arrow" aria-hidden="true">↗</span>
                </button>
              );
            })}
          </div>
        </>
      ) : loading ? (
        <p className="client-loading" role="status">Формуємо білети з доступних питань…</p>
      ) : (
        <button className="client-primary" type="button" onClick={onLoad}>Завантажити білети</button>
      )}
    </section>
  );
}
