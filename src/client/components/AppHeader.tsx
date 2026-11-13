import { useAppContext } from "../AppState";

export function AppHeader() {
  const { view, setView, openTickets, openErrors, review: { savedQuestions, errors } } = useAppContext();
  return (
    <header className="client-header">
      <button className="client-brand" type="button" onClick={() => setView("home")} aria-label="Roadwise — головна">
        <img src="/images/logo-wide.svg" alt="Roadwise" />
      </button>
      <nav className="client-nav" aria-label="Основна навігація">
        <button className={view === "home" ? "is-active" : ""} type="button" onClick={() => setView("home")}>
          Головна
        </button>
        <button
          className={view === "topics" ? "is-active" : ""}
          type="button"
          onClick={() => setView("topics")}
        >
          Теми
        </button>
        <button className={view === "tickets" ? "is-active" : ""} type="button" onClick={() => void openTickets()}>
          Білети
        </button>
        <button className={view === "saved" ? "is-active" : ""} type="button" onClick={() => setView("saved")}>
          Збережені{savedQuestions.length > 0 && <span className="client-nav-badge">{savedQuestions.length}</span>}
        </button>
        <button className={view === "errors" ? "is-active" : ""} type="button" onClick={() => void openErrors()}>
          Помилки{errors.length > 0 && <span className="client-nav-badge">{errors.length}</span>}
        </button>
        <button className={view === "results" ? "is-active" : ""} type="button" onClick={() => setView("results")}>
          Результати
        </button>
        <button className={view === "settings" ? "is-active" : ""} type="button" onClick={() => setView("settings")}>
          Налаштування
        </button>
        <button className={view === "feedback" ? "is-active" : ""} type="button" onClick={() => setView("feedback")}>
          Зв’язок
        </button>
      </nav>
    </header>
  );
}
