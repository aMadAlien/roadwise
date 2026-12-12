export type TestLimitRequest =
  | { mode: "topic"; topic: string }
  | { mode: "ticket"; category: string; ticket: number }
  | { mode: "saved"; total: number };

export interface TestEligibility {
  allowed: boolean;
  limit: number | null;
  remaining: number | null;
  message: string;
}

function isOptionalCount(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
}

export async function getTestEligibility(request: TestLimitRequest): Promise<TestEligibility> {
  const params = new URLSearchParams({ mode: request.mode });
  if (request.mode === "topic") params.set("topic", request.topic);
  else if (request.mode === "ticket") {
    params.set("category", request.category);
    params.set("ticket", String(request.ticket));
  } else params.set("total", String(request.total));

  const response = await fetch(`/api/test-eligibility?${params}`, { cache: "no-store" });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
      ? payload.error
      : `Не вдалося перевірити ліміт тесту (${response.status}).`;
    throw new Error(message);
  }
  if (!payload || typeof payload !== "object" || !("allowed" in payload) || typeof payload.allowed !== "boolean" ||
      !("limit" in payload) || !isOptionalCount(payload.limit) ||
      !("remaining" in payload) || !isOptionalCount(payload.remaining) ||
      !("message" in payload) || typeof payload.message !== "string") {
    throw new Error("Сервер повернув некоректні дані про ліміт тесту.");
  }
  return {
    allowed: payload.allowed,
    limit: payload.limit,
    remaining: payload.remaining,
    message: payload.message,
  };
}
