import { formatDuration } from "../quiz";

interface Props {
  startedAt: number;
  now: number;
  hidden: boolean;
  onToggleVisibility: () => void;
}

export function QuizTimer({ startedAt, now, hidden, onToggleVisibility }: Props) {
  return (
    <button
      className={`client-quiz-timer${hidden ? " is-hidden" : ""}`}
      type="button"
      aria-pressed={hidden}
      aria-label={hidden ? "Показати таймер" : "Приховати таймер"}
      onClick={onToggleVisibility}
    >
      <span aria-hidden="true">◷</span>
      {hidden ? "Час приховано" : formatDuration(now - startedAt)}
    </button>
  );
}
