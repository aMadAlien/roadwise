import { formatDuration } from "../quiz";
import type { TestMode, TestResult } from "../types";

function resultShareModeLabel(mode: TestMode, ticket: number | null): string {
  if (mode === "ticket") return `Білет ${ticket}`;
  if (mode === "random") return "Випадковий іспит";
  if (mode === "topic") return "Тренування за темою";
  if (mode === "mistakes") return "Мої помилки";
  return "Збережені питання";
}

async function createResultShareCard(result: TestResult, modeLabel: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Не вдалося створити картку результату.");
  context.fillStyle = "#f4f8f7";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#17231f";
  context.fillRect(0, 0, canvas.width, 150);
  context.fillStyle = "#fff";
  context.font = "700 34px Arsenal, sans-serif";
  context.fillText("ROADWISE", 72, 94);
  context.fillStyle = "#deeff5";
  context.font = "600 20px DM Sans, sans-serif";
  context.fillText("МОЇ РЕЗУЛЬТАТИ ПДР", 870, 91);
  context.fillStyle = result.passed ? "#449e48" : "#ff805b";
  context.font = "700 150px Arsenal, sans-serif";
  context.fillText(`${Math.round(result.correct / result.total * 100)}%`, 72, 358);
  context.fillStyle = "#17231f";
  context.font = "700 34px Arsenal, sans-serif";
  context.fillText(result.passed ? "Іспит складено" : "Є до чого прагнути", 78, 422);
  context.fillStyle = "#718078";
  context.font = "500 24px DM Sans, sans-serif";
  context.fillText(`Правильних відповідей: ${result.correct} із ${result.total}`, 80, 480);
  context.fillText(modeLabel, 80, 524);
  if (result.durationMs !== null) context.fillText(`Час: ${formatDuration(result.durationMs)}`, 80, 568);
  context.fillStyle = "#449e48";
  context.fillRect(850, 205, 270, 270);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.font = "700 52px Arsenal, sans-serif";
  context.fillText(`${result.correct}/${result.total}`, 985, 330);
  context.font = "500 22px DM Sans, sans-serif";
  context.fillText("правильних", 985, 378);
  context.textAlign = "left";
  context.fillStyle = "#718078";
  context.font = "500 18px DM Sans, sans-serif";
  context.fillText(window.location.host, 80, 606);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Не вдалося зберегти картку результату.")), "image/png");
  });
}

export async function shareResult(result: TestResult, mode: TestMode, ticket: number | null): Promise<string> {
  const url = new URL(window.location.pathname, window.location.origin).href;
  const modeLabel = resultShareModeLabel(mode, ticket);
  const caption = `Мій результат: ${result.correct} з ${result.total} правильних у форматі «${modeLabel.toLowerCase()}» (${Math.round(result.correct / result.total * 100)}%).`;
  const blob = await createResultShareCard(result, modeLabel);
  const file = typeof File === "undefined" ? null : new File([blob], "roadwise-result.png", { type: "image/png" });
  let canShareFile = false;
  if (file && navigator.canShare) {
    try {
      canShareFile = navigator.canShare({ files: [file] });
    } catch (error) {
      console.warn("Could not check whether the result image can be shared.", error);
    }
  }
  if (navigator.share) {
    await navigator.share({ title: "Мій результат Roadwise", text: caption, url, ...(canShareFile && file ? { files: [file] } : {}) });
    return "Результатом поділилися.";
  }

  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "roadwise-result.png";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  let copied = false;
  try {
    await navigator.clipboard.writeText(`${caption} ${url}`);
    copied = true;
  } catch (error) {
    console.warn("Could not copy the shared result.", error);
  }
  return copied ? "Картку завантажено, текст результату скопійовано." : "Картку завантажено. Її можна додати до допису в соцмережі.";
}
