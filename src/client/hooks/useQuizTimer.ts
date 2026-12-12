import { useEffect, useState } from "react";
import { writeRawStorage } from "../storage";

export interface QuizTimerState {
  now: number;
  hidden: boolean;
  toggleVisibility: () => void;
}

export function useQuizTimer(startedAt: number | null, enabled: boolean): QuizTimerState {
  const [now, setNow] = useState(Date.now);
  const [hidden, setHidden] = useState(() => localStorage.getItem("roadwise-timer-hidden") === "1");

  useEffect(() => {
    if (!enabled || startedAt === null) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [enabled, startedAt]);

  function toggleVisibility() {
    const nextHidden = !hidden;
    setHidden(nextHidden);
    writeRawStorage("roadwise-timer-hidden", nextHidden ? "1" : "0");
  }

  return { now, hidden, toggleVisibility };
}
