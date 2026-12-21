import type { Instructor, InstructorCategory, InstructorFilters, InstructorSearch, Transmission } from "../types";

const categories: InstructorCategory[] = ["A", "B", "C", "D", "BE"];
const transmissions: Transmission[] = ["Механіка", "Автомат"];

export interface InstructorPage {
  instructors: Instructor[];
  total: number;
  page: number;
  limit: number;
  cities: string[];
  districts: string[];
}

export type InstructorStatus = "PENDING" | "APPROVED" | "REJECTED" | "DEACTIVATED";
export type AdminInstructorStatus = InstructorStatus | "ALL";
export type AdminInstructorSort = "newest" | "oldest" | "name-asc" | "name-desc" | "price-asc" | "price-desc";

export interface AdminInstructor extends Omit<Instructor, "email"> {
  id: string;
  status: InstructorStatus;
  email: string | null;
  updatedAt: string;
  ownerTelegramId: string | null;
  moderationNote: string | null;
}

export interface AdminInstructorPage {
  instructors: AdminInstructor[];
  total: number;
  page: number;
  limit: number;
  counts: Record<AdminInstructorStatus, number>;
}

async function responseJson(response: Response) {
  const data: unknown = await response.json();
  if (!response.ok) {
    const message = typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
      ? data.error : "Не вдалося виконати запит. Спробуй пізніше.";
    throw new Error(message);
  }
  return data;
}

export async function getInstructors(filters: InstructorFilters, page: number, signal?: AbortSignal): Promise<InstructorPage> {
  const params = new URLSearchParams({ page: String(page), limit: "6", sort: filters.sort });
  for (const key of ["city", "district", "category", "transmission", "minPrice", "maxPrice"] as const) {
    if (filters[key] !== "") params.set(key, String(filters[key]));
  }
  const response = await fetch(`/api/instructors?${params}`, { signal });
  return await responseJson(response) as InstructorPage;
}

export async function getInstructorBySlug(slug: string, signal?: AbortSignal): Promise<Instructor | null> {
  const response = await fetch(`/api/instructors/${encodeURIComponent(slug)}`, { signal });
  if (response.status === 404) return null;
  const data = await responseJson(response) as { instructor: Instructor };
  return data.instructor;
}

export async function createInstructor(form: FormData): Promise<void> {
  await responseJson(await fetch("/api/instructors", { method: "POST", body: form }));
}

export async function getOwnInstructor(signal?: AbortSignal): Promise<AdminInstructor | null> {
  const response = await fetch("/api/instructors/me", { cache: "no-store", signal });
  if (response.status === 404) return null;
  const data = await responseJson(response) as { instructor: AdminInstructor };
  return data.instructor;
}

export async function updateOwnInstructor(form: FormData): Promise<AdminInstructor> {
  const data = await responseJson(await fetch("/api/instructors/me", { method: "PUT", body: form })) as { instructor: AdminInstructor };
  return data.instructor;
}

export async function resubmitOwnInstructor(): Promise<void> {
  await responseJson(await fetch("/api/instructors/me/resubmit", { method: "POST" }));
}

export async function claimInstructor(key: string, id: string, telegramId: string): Promise<void> {
  await responseJson(await fetch(`/api/admin/instructors/${encodeURIComponent(id)}/claim`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ telegramId })
  }));
}

export async function getAdminInstructors(key: string, status: AdminInstructorStatus, page: number, sort: AdminInstructorSort, signal?: AbortSignal): Promise<AdminInstructorPage> {
  const params = new URLSearchParams({ status, page: String(page), sort });
  const response = await fetch(`/api/admin/instructors?${params}`, {
    headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal
  });
  return await responseJson(response) as AdminInstructorPage;
}

export async function updateInstructorModeration(
  key: string, id: string, update: { status?: InstructorStatus; moderationNote?: string }
): Promise<void> {
  await responseJson(await fetch(`/api/admin/instructors/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(update)
  }));
}

export function instructorSearchFromParams(params: URLSearchParams): InstructorSearch {
  const city = params.get("city") || "";
  const category = params.get("category") || "";
  const transmission = params.get("transmission") || "";
  return {
    city: city.length <= 80 ? city : "",
    category: categories.find((item) => item === category) || "",
    transmission: transmissions.find((item) => item === transmission) || ""
  };
}
