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
if (isInstructorRoute) {
  document.body.classList.add("instructors-mode");
  rootElement.textContent = "Завантажуємо каталог інструкторів…";
  void import("../modules/instructors/InstructorPlatform").then(({ InstructorPlatform }) => {
    root.render(
      <StrictMode>
        <InstructorPlatform />
      </StrictMode>
    );
  });
} else {
  rootElement.textContent = "Завантажуємо збережені дані…";
  void initializeAccountDataSync().finally(() => {
    root.render(
      <StrictMode>
        <AppStateProvider>
          <App />
        </AppStateProvider>
      </StrictMode>
    );
  });
}
