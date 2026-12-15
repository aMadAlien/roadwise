import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AppStateProvider } from "./AppState";
import { initializeAccountDataSync } from "../../account-data-sync.js";
import { instructorPagePath } from "../modules/instructors/routes";
import "./tailwind.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("React root element was not found.");
}

const root = createRoot(rootElement);
const pathname = instructorPagePath(window.location.pathname);
const isInstructorRoute = pathname === "/instructors" || pathname.startsWith("/instructors/") || pathname.startsWith("/instructor/");

function hidePageLoader(id: string) {
  const loader = document.getElementById(id);
  if (!loader || loader.classList.contains("is-hidden")) return;
  loader.setAttribute("aria-hidden", "true");
  loader.classList.add("is-hidden");
  loader.addEventListener("transitionend", () => loader.remove(), { once: true });
  window.setTimeout(() => loader.remove(), 500);
}

const hideInstructorLoader = () => hidePageLoader("instructor-page-loader");
const hideClientLoader = () => hidePageLoader("client-page-loader");

if (isInstructorRoute) {
  document.body.classList.add("instructors-mode");
  rootElement.textContent = "";
  void import("../modules/instructors/InstructorPlatform").then(({ InstructorPlatform }) => {
    root.render(
      <StrictMode>
        <InstructorPlatform onReady={hideInstructorLoader} />
      </StrictMode>
    );
  }).catch((error: unknown) => {
    console.error("Не вдалося завантажити сторінку інструкторів", error);
    rootElement.textContent = "Не вдалося завантажити сторінку. Спробуй оновити її.";
    hideInstructorLoader();
  });
} else {
  void initializeAccountDataSync().catch((error: unknown) => {
    console.error("Не вдалося синхронізувати дані облікового запису", error);
  }).finally(() => {
    root.render(
      <StrictMode>
        <AppStateProvider>
          <App onReady={hideClientLoader} />
        </AppStateProvider>
      </StrictMode>
    );
  });
}
