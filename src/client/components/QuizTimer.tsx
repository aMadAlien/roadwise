import Button from "../elements/Button";
import { formatDuration } from "../quiz";
import TimerIcon from "../assets/icons/TimerIcon";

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
    <Button
      className={`client-quiz-timer${hidden ? " is-hidden" : ""}`}
      mode="green-light"
      type="button"
      aria-pressed={hidden}
      aria-label={hidden ? "Показати таймер" : "Приховати таймер"}
      onClick={onToggleVisibility}
    >
      <div className="client-quiz-timer__inner">
        <TimerIcon aria-hidden="true" />
        {hidden ?
          // "Час приховано"
          ""
          : formatDuration(displayTime)}
      </div>
    </Button>
  );
}
