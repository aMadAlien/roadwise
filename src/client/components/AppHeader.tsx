import { useEffect, useState } from "react";
import { useAppContext } from "../AppState";
import { instructorPath } from "../../modules/instructors/routes";

type IconName = "home" | "test" | "tickets" | "results" | "saved" | "errors" | "settings" | "feedback";

function SidebarIcon({ name }: { name: IconName }) {
  const icons = {
    home: <g fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 12.2039C2 9.91549 2 8.77128 2.5192 7.82274C3.0384 6.87421 3.98695 6.28551 5.88403 5.10813L7.88403 3.86687C9.88939 2.62229 10.8921 2 12 2C13.1079 2 14.1106 2.62229 16.116 3.86687L18.116 5.10812C20.0131 6.28551 20.9616 6.87421 21.4808 7.82274C22 8.77128 22 9.91549 22 12.2039V13.725C22 17.6258 22 19.5763 20.8284 20.7881C19.6569 22 17.7712 22 14 22H10C6.22876 22 4.34315 22 3.17157 20.7881C2 19.5763 2 17.6258 2 13.725V12.2039Z" /><path strokeLinecap="round" d="M15 18H9" /></g>,
    test: <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5"><path strokeLinejoin="round" d="M14 16L16.1 18.5L20 13.5" /><path d="M21 6L3 6M21 10L3 10M10 14H3M10 18H3" /></g>,
    tickets: <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 19a2 2 0 0 0 2-2v-3a2 2 0 1 1 0-4V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3a2 2 0 1 1 0 4v3a2 2 0 0 0 2 2zm-7-7.25v.5M12 8v.5m0 7v.5" />,
    results: <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5"><path d="M3 3V21H21M8 17V10M12 17V7M16 17V13" /></g>,
    saved: <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 7.8c0-1.68 0-2.52.327-3.162a3 3 0 0 1 1.311-1.311C6.28 3 7.12 3 8.8 3h6.4c1.68 0 2.52 0 3.162.327a3 3 0 0 1 1.311 1.311C20 5.28 20 6.12 20 7.8V21l-8-4.5l-8 4.5z" />,
    errors: <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 8v4m0 4h.01M10.3 3.7L2.8 17a2 2 0 0 0 1.74 3h14.92a2 2 0 0 0 1.74-3L13.7 3.7a2 2 0 0 0-3.4 0Z" />,
    settings: <><path d="M4 7h9m4 0h3M4 17h3m4 0h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
    feedback: <><circle cx="12" cy="12" r="3" /><path d="M13.7654 2.15224C13.3978 2 12.9319 2 12 2C11.0681 2 10.6022 2 10.2346 2.15224C9.74457 2.35523 9.35522 2.74458 9.15223 3.23463C9.05957 3.45834 9.0233 3.7185 9.00911 4.09799C8.98826 4.65568 8.70226 5.17189 8.21894 5.45093C7.73564 5.72996 7.14559 5.71954 6.65219 5.45876C6.31645 5.2813 6.07301 5.18262 5.83294 5.15102C5.30704 5.08178 4.77518 5.22429 4.35436 5.5472C4.03874 5.78938 3.80577 6.1929 3.33983 6.99993C2.87389 7.80697 2.64092 8.21048 2.58899 8.60491C2.51976 9.1308 2.66227 9.66266 2.98518 10.0835C3.13256 10.2756 3.3397 10.437 3.66119 10.639C4.1338 10.936 4.43789 11.4419 4.43786 12C4.43783 12.5581 4.13375 13.0639 3.66118 13.3608C3.33965 13.5629 3.13248 13.7244 2.98508 13.9165C2.66217 14.3373 2.51966 14.8691 2.5889 15.395C2.64082 15.7894 2.87379 16.193 3.33973 17C3.80568 17.807 4.03865 18.2106 4.35426 18.4527C4.77508 18.7756 5.30694 18.9181 5.83284 18.8489C6.07289 18.8173 6.31632 18.7186 6.65204 18.5412C7.14547 18.2804 7.73556 18.27 8.2189 18.549C8.70224 18.8281 8.98826 19.3443 9.00911 19.9021C9.02331 20.2815 9.05957 20.5417 9.15223 20.7654C9.35522 21.2554 9.74457 21.6448 10.2346 21.8478C10.6022 22 11.0681 22 12 22C12.9319 22 13.3978 22 13.7654 21.8478C14.2554 21.6448 14.6448 21.2554 14.8477 20.7654C14.9404 20.5417 14.9767 20.2815 14.9909 19.902C15.0117 19.3443 15.2977 18.8281 15.781 18.549C16.2643 18.2699 16.8544 18.2804 17.3479 18.5412C17.6836 18.7186 17.927 18.8172 18.167 18.8488C18.6929 18.9181 19.2248 18.7756 19.6456 18.4527C19.9612 18.2105 20.1942 17.807 20.6601 16.9999C21.1261 16.1929 21.3591 15.7894 21.411 15.395C21.4802 14.8691 21.3377 14.3372 21.0148 13.9164C20.8674 13.7243 20.6602 13.5628 20.3387 13.3608C19.8662 13.0639 19.5621 12.558 19.5621 11.9999C19.5621 11.4418 19.8662 10.9361 20.3387 10.6392C20.6603 10.4371 20.8675 10.2756 21.0149 10.0835C21.3378 9.66273 21.4803 9.13087 21.4111 8.60497C21.3592 8.21055 21.1262 7.80703 20.6602 7C20.1943 6.19297 19.9613 5.78945 19.6457 5.54727C19.2249 5.22436 18.693 5.08185 18.1671 5.15109C17.9271 5.18269 17.6837 5.2813 17.3479 5.4588C16.8545 5.71959 16.2644 5.73002 15.7811 5.45096C15.2977 5.17191 15.0117 4.65566 14.9909 4.09794C14.9767 3.71848 14.9404 3.45833 14.8477 3.23463C14.6448 2.74458 14.2554 2.35523 13.7654 2.15224Z" /></>,
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {name === "feedback" ? (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">{icons[name]}</g>
      ) : (
        icons[name]
      )}
    </svg>
  );
}

export function AppHeader() {
  const { view, setView, openTickets, openErrors, review: { savedQuestions, errors } } = useAppContext();
  const [collapsed, setCollapsed] = useState(true);

  useEffect(() => {
    if (collapsed) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCollapsed(true);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [collapsed]);

  const navigation: {
    label: string;
    icon: IconName;
    active: boolean;
    onClick: () => void;
    count?: number;
  }[] = [
      { label: "Головна", icon: "home", active: view === "home", onClick: () => setView("home") },
      { label: "Мій тест", icon: "test", active: view === "topics" || view === "quiz", onClick: () => setView("topics") },
      { label: "Білети", icon: "tickets", active: view === "tickets", onClick: () => void openTickets() },
      { label: "Результати", icon: "results", active: view === "results" || view === "result", onClick: () => setView("results") },
      { label: "Збережені", icon: "saved", active: view === "saved", onClick: () => setView("saved"), count: savedQuestions.length },
      { label: "Помилки", icon: "errors", active: view === "errors", onClick: () => void openErrors(), count: errors.length },
      { label: "Режим відповіді", icon: "settings", active: view === "settings", onClick: () => setView("settings") },
    ];

  return (
    <div className="client-sidebar-slot">
      {!collapsed && <button className="client-sidebar-backdrop" type="button" aria-label="Згорнути меню" onClick={() => setCollapsed(true)} />}
      <aside className={`client-sidebar${collapsed ? " is-collapsed" : ""}`}>
        <button className="client-sidebar-brand" type="button" onClick={() => { setCollapsed(true); setView("home"); }} aria-label="Roadwise — головна">
          <img className="client-sidebar-logo-wide" src="/images/logo-wide.svg" alt="" />
          <img className="client-sidebar-logo-compact" src="/images/logo-compact.svg" alt="" />
        </button>
        <button
          className="client-sidebar-toggle"
          type="button"
          onClick={() => setCollapsed((current) => !current)}
          aria-label={collapsed ? "Розгорнути меню" : "Згорнути меню"}
          aria-expanded={!collapsed}
          title={collapsed ? "Розгорнути меню" : "Згорнути меню"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={collapsed ? "m9 18 6-6-6-6" : "m15 18-6-6 6-6"} /></svg>
        </button>
        <nav className="client-sidebar-nav" aria-label="Основна навігація">
          {navigation.map(({ label, icon, active, onClick, count }) => (
            <button
              className={`client-sidebar-link${active ? " is-active" : ""}`}
              type="button"
              key={label}
              onClick={() => { setCollapsed(true); onClick(); }}
              aria-label={label}
              title={collapsed ? label : undefined}
            >
              <SidebarIcon name={icon} />
              <span className="client-sidebar-label">{label}</span>
              {count !== undefined && count > 0 && <span className={`${label == "Помилки" ? "client-sidebar-badge--error " : ""}client-sidebar-badge`}>{count}</span>}
            </button>
          ))}
          {/* <a className="client-sidebar-link" href={instructorPath("/instructors")} aria-label="Інструктори" title={collapsed ? "Інструктори" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 14h18l-1.6-5a3 3 0 0 0-2.9-2.1h-9A3 3 0 0 0 6.6 9L5 14m-2 0v4h2m16-4v4h-2M6 18h12M7 14a1.5 1.5 0 1 0 0 .01m10-.01a1.5 1.5 0 1 0 0 .01" /></svg>
            <span className="client-sidebar-label">Інструктори</span>
          </a> */}
        </nav>
        <div className="client-sidebar-bottom">
          <button
            className={`client-sidebar-link${view === "feedback" ? " is-active" : ""}`}
            type="button"
            onClick={() => { setCollapsed(true); setView("feedback"); }}
            aria-label="Зворотний зв’язок"
            title={collapsed ? "Зворотний зв’язок" : undefined}
          >
            <SidebarIcon name="feedback" />
            <span className="client-sidebar-label">Зворотний зв’язок</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
