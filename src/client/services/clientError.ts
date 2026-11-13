let lastClientErrorAt = 0;

export function reportClientError(error: Error | string) {
  if (Date.now() - lastClientErrorAt < 30_000) return;
  lastClientErrorAt = Date.now();
  const normalizedError = typeof error === "string" ? new Error(error) : error;
  void fetch("/api/client-error", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: normalizedError.message,
      stack: normalizedError.stack ?? "",
      url: window.location.href,
    }),
    keepalive: true,
  }).then((response) => {
    if (!response.ok) throw new Error(`Client error report failed (${response.status}).`);
  }).catch((reportingError: unknown) => {
    console.error("Could not report client error.", reportingError);
  });
}
