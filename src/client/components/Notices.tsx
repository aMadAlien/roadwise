import type { SavedTopicTest } from "../types";

export function ErrorNotice({ message, retry, loading, onClose }: { message: string; retry: (() => void) | null; loading: boolean; onClose: () => void }) {
  return (
    <div className="client-alert" role="alert">
      <span>{message}</span>
      {retry && (
        <button className="client-alert-retry" type="button" onClick={retry} disabled={loading}>
          Повторити
        </button>
      )}
      <button type="button" onClick={onClose} aria-label="Закрити повідомлення">
        ×
      </button>
    </div>
  );
}

export function TestAttemptLimitNotice({ message, onClose }: { message: string; onClose: () => void }) {
  if (!message) return null;
  return (
    <div className="client-test-limit-notice" role="alert">
      <span>{message}</span>
      <button type="button" aria-label="Закрити повідомлення" onClick={onClose}>×</button>
    </div>
  );
}

export function VisitorThanksNotice({ onReaction }: { onReaction: (action: "please" | "close") => void }) {
  return (
    <div className="client-visitor-thanks" role="status">
      <span>Дякуємо, що знайшли помилку та повідомили про неї! Для нас це важливо 😌</span>
      <div>
        <button type="button" onClick={() => onReaction("please")}>Будь ласка</button>
        <button type="button" aria-label="Закрити" onClick={() => onReaction("close")}>Закрити</button>
      </div>
    </div>
  );
}

export function ResumeTestNotice({ test, onResume }: { test: SavedTopicTest; onResume: () => void }) {
  return (
    <div className="client-resume-banner" role="status">
      <span>
        Є незавершений тест: {test.mode === "topic" ? `«${test.topic}»` : test.mode === "random" ? "випадковий іспит" : "мої помилки"}.
      </span>
      <button className="client-text-button" type="button" onClick={onResume}>
        Продовжити →
      </button>
    </div>
  );
}

export function LoadingNotice() {
  return <div className="client-loading-overlay" role="status">Завантажуємо питання…</div>;
}
