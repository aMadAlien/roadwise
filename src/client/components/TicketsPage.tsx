import { RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import type { Question, RandomCategory, TicketCategory, TicketProgress } from "../types";

interface Props {
  tickets: Question[][] | null;
  category: TicketCategory | null;
  instructorMode: boolean;
  ticketProgress: Record<string, TicketProgress>;
  loading: boolean;
  onHome: () => void;
  onSelectCategory: (category: TicketCategory) => void;
  onChangeCategory: () => void;
  onSelect: (category: TicketCategory, ticketNumber: number) => void;
}

export function TicketsPage({
  tickets, category, instructorMode, ticketProgress, loading, onHome, onSelectCategory, onChangeCategory, onSelect,
}: Props) {
  return (
    <section className="client-section client-topics-page">
      <button className="client-back-link" type="button" onClick={onHome}>← Головна</button>
      <p className="client-eyebrow">Підготовка до іспиту</p>
      <h1>Тести за білетами</h1>
      <p className="client-lead">{category === "instructor" ? "Білети по 60 питань з усіх тем для інструкторського іспиту." : "Обери категорію посвідчення, щоб переглянути відповідні білети по 19–20 питань."}</p>
      {category ? (
        <>
          {!(category === "instructor" && instructorMode) && (
            <button className="client-back-link" type="button" onClick={onChangeCategory}>← Обрати іншу категорію</button>
          )}
          <h2>{category === "instructor" ? "Усі теми · режим інструктора" : `Категорія ${RANDOM_TEST_CATEGORIES[category].label}`}</h2>
          {tickets ? (
            <>
              <p className="client-ticket-summary">
                {tickets.length} білетів · {tickets.reduce((total, ticket) => total + ticket.length, 0).toLocaleString("uk-UA")} питань
              </p>
              <div className="client-ticket-grid">
                {tickets.map((ticket, index) => {
                  const number = index + 1;
                  const progress = ticketProgress[`${category}:${number}`];
                  return (
                    <button
                      className={`client-ticket-card${progress?.passed ? " is-passed" : progress ? " is-attempted" : ""}`}
                      type="button"
                      key={number}
                      disabled={loading}
                      onClick={() => onSelect(category, number)}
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
            <p className="client-loading" role="status">Формуємо білети для категорії…</p>
          ) : null}
        </>
      ) : (
        <div className="client-ticket-grid">
          {Object.entries(RANDOM_TEST_CATEGORIES).map(([key, option]) => (
            <button
              className="client-ticket-card"
              type="button"
              key={key}
              disabled={loading}
              onClick={() => onSelectCategory(key as RandomCategory)}
            >
              <span className="client-ticket-number">КАТЕГОРІЯ</span>
              <span className="client-ticket-title">{option.label}</span>
              <span className="client-ticket-count">Обрати білети</span>
              <span className="client-ticket-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
          <button
            className="client-ticket-card"
            type="button"
            disabled={loading}
            onClick={() => onSelectCategory("instructor")}
          >
            <span className="client-ticket-number">УСІ ТЕМИ</span>
            <span className="client-ticket-title">Інструктор</span>
            <span className="client-ticket-count">60 питань у білеті</span>
            <span className="client-ticket-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      )}
    </section>
  );
}
