import { useEffect, useState } from "react";
import { reportClientError } from "../services/clientError";
import type { Question } from "../types";

export function QuestionImage({ question, loading = "eager" }: { question: Question; loading?: "eager" | "lazy" }) {
  const [imageSrc, setImageSrc] = useState(question.image ?? "");
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    setImageSrc(question.image ?? "");
    setFailed(false);
    setRetried(false);
  }, [question.id, question.image]);

  if (!question.image) return null;

  return (
    <div className="client-question-image-frame">
      {!failed && (
        <img
          className="client-question-image"
          src={imageSrc}
          alt={`Ілюстрація до питання ${question.id}`}
          loading={loading}
          onError={() => {
            setFailed(true);
            if (retried) {
              reportClientError(`Зображення не завантажилось після повторної спроби: ${question.image} (питання ${question.id})`);
            }
          }}
        />
      )}
      {failed && (
        <div className="client-question-image-fallback" role="status">
          <p>{retried ? "Перепрошуємо, зображення тимчасово недоступне." : "Не вдалося завантажити зображення."}</p>
          {!retried && (
            <button
              className="client-secondary"
              type="button"
              onClick={() => {
                setRetried(true);
                setFailed(false);
                const separator = question.image?.includes("?") ? "&" : "?";
                setImageSrc(`${question.image}${separator}retry=${Date.now()}`);
              }}
            >
              Спробувати ще раз
            </button>
          )}
        </div>
      )}
    </div>
  );
}
