import { RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import type { Question, RandomCategory, TicketCategory, TicketProgress } from "../types";
import Button from "../elements/Button";

interface Props {
  tickets: Question[][] | null;
  ticketPreview: { count: number; totalQuestions: number } | null;
  category: TicketCategory | null;
  instructorMode: boolean;
  ticketProgress: Partial<Record<TicketCategory, Record<number, TicketProgress>>>;
  loading: boolean;
  onHome: () => void;
  onSelectCategory: (category: TicketCategory) => void;
  onChangeCategory: () => void;
  onSelect: (category: TicketCategory, ticketNumber: number) => void;
}

export function TicketsPage({
  tickets, ticketPreview, category, instructorMode, ticketProgress, loading, onSelectCategory, onChangeCategory, onSelect,
}: Props) {
  return (
    <section className="client-section client-topics-page">
      {/* <p className="client-eyebrow">ТЕСТИ ПО БІЛЕТАХ</p> */}
      <div className="title__overlay mb-10">

        <h1>Тести за <span>білетами</span></h1>
        {category === "instructor" ?
          <p className="client-lead">Білети по 60 питань з усіх тем для інструкторського іспиту.</p> :
          <p className="client-lead">
            Усі екзаменаційні питання, згруповані за категоріями, а також окремий розділ для майбутніх інструкторів із власними умовами складання іспиту.
            <br />
            На тебе чекають 20 питань за 20 хвилин. Результати зберігаються автоматично, а за успішно складені іспити отримуй пряники для участі в загальному рейтингу!
          </p>
        }
      </div>
      {category ? (
        <>
          {!(category === "instructor" && instructorMode) && (
            <button className="client-back-link" type="button" onClick={onChangeCategory}>← Обрати іншу категорію</button>
          )}
          <h2>{category === "instructor" ? "Усі теми · режим інструктора" : `Категорія ${RANDOM_TEST_CATEGORIES[category].label}`}</h2>
          {ticketPreview ? (
            <>
              <div className="client-ticket-summary btn-standart">
                <div className="client-ticket-item">
                  <div className="client-ticket-summary-icon">
                    <img src="https://img.icons8.com/?size=100&id=f3o1AGoVZ2Un&format=png&color=000000" alt="" />
                  </div>
                  <div>
                    <span className="client-ticket-summary-number">
                      {ticketPreview.count}
                    </span>
                    <span>
                      білетів
                    </span>
                  </div>
                </div>

                <span className="client-ticket-summary-divider" />

                <div className="client-ticket-item">
                  <div className="client-ticket-summary-icon">
                    <img src="https://img.icons8.com/?size=100&id=AefXIkx4A693&format=png&color=000000" alt="" />
                  </div>
                  <div>
                    <span className="client-ticket-summary-number">
                      {ticketPreview.totalQuestions.toLocaleString("uk-UA")}
                    </span>
                    <span>
                      всього питань
                    </span>
                  </div>
                </div>
              </div>



              <div className="client-ticket-grid">
                {Array.from({ length: ticketPreview.count }, (_, index) => {
                  const number = index + 1;
                  const progress = ticketProgress[category]?.[number];
                  return (
                    <button
                      className={`client-ticket-card${progress?.passed ? " is-passed" : progress ? " is-attempted" : ""}`}
                      type="button"
                      key={number}
                      disabled={loading}
                      onClick={() => onSelect(category, number)}
                    >
                      <span className="client-ticket-number">{String(number).padStart(2, "0")}</span>
                      <div className="client-ticket-content">
                        <span className="client-ticket-title">Білет {number}</span>
                        <span className="client-ticket-count">{category === "instructor" ? "60 питань" : (
                          progress?.mistakes ? `${progress?.mistakes} з 20 помилок` :
                            progress?.passed ? "20 питань без жодної помилки!" : "20 питань"
                        )}</span>
                      </div>
                      <span className="client-ticket-arrow btn-standart" aria-hidden="true">
                        <svg xmlns="http://www.w3.org/2000/svg" width="22px" height="22px" viewBox="0 0 24 24"><path fill="#000000" d="m3.55 12l7.35 7.35q.375.375.363.875t-.388.875q-.375.375-.875.375t-.875-.375l-7.7-7.675q-.3-.3-.45-.675T.825 12q0-.375.15-.75t.45-.675l7.7-7.7q.375-.375.888-.363t.887.388q.375.375.375.875t-.375.875L3.55 12Z" /></svg>
                      </span>
                      {/* {progress && (
                        <span className="client-ticket-status">
                          {progress.passed ? "✓ Складено" : "Не складено"} · {progress.mistakes} помилок
                        </span>
                      )} */}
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
        <div className="client-category-grid">
          {Object.entries(RANDOM_TEST_CATEGORIES).map(([key, option]) => (
            <button
              className="client-category-card"
              type="button"
              key={key}
              disabled={loading}
              onClick={() => onSelectCategory(key as RandomCategory)}
            >
              {/* <span className="client-ticket-number">КАТЕГОРІЯ</span> */}
              <span className="client-ticket-title">{option.label}</span>
              {/* <span className="client-ticket-count">Обрати білети</span> */}
              {/* <span className="client-ticket-arrow" aria-hidden="true">↗</span> */}
            </button>
          ))}
          <button
            className="client-category-card"
            type="button"
            disabled={loading}
            onClick={() => onSelectCategory("instructor")}
          >
            {/* <span className="client-ticket-number">УСІ ТЕМИ</span> */}
            <span className="client-ticket-title">Інструктор</span>
            {/* <span className="client-ticket-count">60 питань у білеті</span> */}
            {/* <span className="client-ticket-arrow" aria-hidden="true">↗</span> */}
          </button>
        </div>
      )}
    </section>
  );
}
