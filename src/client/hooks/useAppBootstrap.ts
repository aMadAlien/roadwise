import { useEffect, useState } from "react";
import { readTopicTests } from "../../../topic-test-storage.js";
import { isSavedTopicTest } from "../quiz";
import { reportClientError } from "../services/clientError";
import { CURRENT_TEST_KEY, HISTORY_KEY, readStorage } from "../storage";
import type { SavedTopicTest, TopicEntry } from "../types";

interface Options {
  showError: (message: string, retry?: () => void) => void;
  clearError: () => void;
}

export function useAppBootstrap({ showError, clearError }: Options) {
  const [topics, setTopics] = useState<TopicEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [savedTest, setSavedTest] = useState<SavedTopicTest | null>(null);
  const [visitorThanksVisible, setVisitorThanksVisible] = useState(false);
  const [bugReportThanksOpen, setBugReportThanksOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [ticketsIntroOpen, setTicketsIntroOpen] = useState(false);
  const [promptsReady, setPromptsReady] = useState(false);

  function retryCatalogLoad() {
    clearError();
    setLoading(true);
    setCatalogAttempt((attempt) => attempt + 1);
  }

  useEffect(() => {
    let active = true;
    fetch("/questions.by-topic/index.json", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Не вдалося завантажити теми (${response.status}).`);
        return response.json() as Promise<TopicEntry[]>;
      })
      .then((catalog) => {
        if (active) {
          setTopics(catalog);
          const saved = readStorage<unknown>(CURRENT_TEST_KEY, null);
          const lastTopicTest = readTopicTests().at(-1) ?? null;
          if (isSavedTopicTest(saved) && saved.mode !== "topic") setSavedTest(saved);
          else setSavedTest(lastTopicTest);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          reportClientError(error instanceof Error ? error : String(error));
          showError(error instanceof Error ? error.message : "Не вдалося завантажити теми.", retryCatalogLoad);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [catalogAttempt]);

  useEffect(() => {
    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "page_view", mode: "none", topic: "all", total: 0 }),
      keepalive: true,
    }).then((response) => {
      if (!response.ok) throw new Error(`Page view analytics failed (${response.status}).`);
    }).catch((error: unknown) => console.error("Could not record page view.", error));
  }, []);

  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      reportClientError(event.error instanceof Error ? event.error : new Error(event.message));
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      reportClientError(event.reason instanceof Error ? event.reason : String(event.reason ?? "Unhandled promise rejection"));
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load visitor personalization (${response.status}).`);
        return response.text();
      })
      .then((html) => {
        if (!active) return;
        const document = new DOMParser().parseFromString(html, "text/html");
        setVisitorThanksVisible(Boolean(document.querySelector("#visitor-thanks:not(.hidden)")));
        setBugReportThanksOpen(Boolean(document.querySelector('#bug-report-thanks-modal[data-eligible="true"]')));
      })
      .catch((error: unknown) => console.error("Could not load visitor personalization.", error));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const returningVisitor = localStorage.getItem("roadwise_visited") === "1";
    localStorage.setItem("roadwise_visited", "1");
    const completedTests = readStorage<unknown[]>(HISTORY_KEY, []);
    const introTimeout = window.setTimeout(() => {
      if (!returningVisitor && !localStorage.getItem("roadwise-tickets-intro-seen")) setTicketsIntroOpen(true);
    }, 500);
    const ratingTimeout = window.setTimeout(() => {
      if (returningVisitor && completedTests.length >= 5 && !localStorage.getItem("roadwise-rating")) setRatingOpen(true);
    }, 650);
    const promptsReadyTimeout = window.setTimeout(() => setPromptsReady(true), 800);
    return () => {
      window.clearTimeout(introTimeout);
      window.clearTimeout(ratingTimeout);
      window.clearTimeout(promptsReadyTimeout);
    };
  }, [loading]);

  function reportVisitorThanksReaction(action: "please" | "close") {
    setVisitorThanksVisible(false);
    void fetch("/api/visitor-thanks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
      keepalive: true,
    }).then((response) => {
      if (!response.ok) throw new Error(`Visitor thanks reaction failed (${response.status}).`);
    }).catch((error: unknown) => console.error("Could not record visitor thanks reaction.", error));
  }

  function closeTicketsIntro() {
    localStorage.setItem("roadwise-tickets-intro-seen", "1");
    setTicketsIntroOpen(false);
  }

  return {
    topics, loading, savedTest, retryCatalogLoad, visitorThanksVisible, reportVisitorThanksReaction,
    bugReportThanksOpen, setBugReportThanksOpen, ratingOpen, setRatingOpen, ticketsIntroOpen,
    setTicketsIntroOpen, closeTicketsIntro, promptsReady,
  };
}
