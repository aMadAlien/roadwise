const labels: Record<string, string> = {
  PENDING: "На модерації",
  APPROVED: "Схвалено",
  REJECTED: "Відхилено",
  DEACTIVATED: "Деактивовано",
  DRAFT: "Чернетка",
  PUBLISHED: "Опубліковано",
  HIDDEN: "Приховано",
  ACCEPTED: "Підтверджено",
  ALL: "Всі"
};

export function statusLabel(status: string): string {
  return labels[status] || `Невідомий статус (${status})`;
}
