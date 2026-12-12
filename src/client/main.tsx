import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AppStateProvider } from "./AppState";
import { initializeAccountDataSync } from "../../account-data-sync.js";
import "./tailwind.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("React root element was not found.");
}

rootElement.textContent = "Завантажуємо збережені дані…";
void initializeAccountDataSync().finally(() => {
  createRoot(rootElement).render(
    <StrictMode>
      <AppStateProvider>
        <App />
      </AppStateProvider>
    </StrictMode>
  );
});
