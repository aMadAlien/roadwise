import { formatDuration } from "../quiz";

interface Props {
  startedAt: number;
  now: number;
  durationMs?: number;
  hidden: boolean;
  onToggleVisibility: () => void;
}

export function QuizTimer({ startedAt, now, durationMs, hidden, onToggleVisibility }: Props) {
  const elapsed = now - startedAt;
  const displayTime = durationMs === undefined ? elapsed : Math.max(0, durationMs - elapsed);
  return (
    <button
      className={`client-quiz-timer${hidden ? " is-hidden" : ""}`}
      type="button"
      aria-pressed={hidden}
      aria-label={hidden ? "Показати таймер" : "Приховати таймер"}
      onClick={onToggleVisibility}
    >
      <span aria-hidden="true">◷</span>
      {hidden ? "Час приховано" : formatDuration(displayTime)}
    </button>
  );
}
