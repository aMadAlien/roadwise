import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { instructorPath } from "../routes";
import { InstructorLogin, useInstructorAuth } from "../components/InstructorAuth";
import { InstructorDropdown, type InstructorDropdownOption } from "../components/InstructorDropdown";
import { PhoneInput } from "../components/PhoneInput";
import { statusLabel } from "../statusLabels";

type SchoolData = {
  name: string; shortDescription: string; description: string; city: string; address: string;
  phone: string; email: string; website: string; socialUrls: string[]; categories: string[];
  theoryFormat: string; theoryPrice: number | null; practicePrice: number | null; duration: string;
  transmissions: string[]; individualSchedule: boolean;
};
type School = Omit<SchoolData, "shortDescription" | "description" | "email" | "website" | "duration"> & {
  id: string; slug: string; shortDescription: string | null; description: string | null;
  email: string | null; website: string | null; duration: string | null;
  createdAt: string;
  logoUrl: string; photoUrls: string[]; moderationStatus?: string; publicationStatus?: string;
  moderationNote?: string | null;
  instructors?: { slug: string; firstName: string; lastName: string; city: string }[];
};
type SchoolCatalogFilters = {
  search: string;
  city: string;
  category: string;
  categories: string[];
  formats: string[];
  maxPrice: number;
};
type SchoolSort = "newest" | "name" | "price";
type SchoolModerationStatus = "PENDING" | "APPROVED" | "REJECTED" | "ALL";
type SchoolAdminSort = "newest" | "oldest" | "name-asc" | "name-desc" |
  "theory-price-asc" | "theory-price-desc" | "practice-price-asc" | "practice-price-desc";
type SchoolAdminResult = {
  schools: School[]; total: number; page: number; limit: number;
  counts: Record<SchoolModerationStatus, number>;
};
function isSchoolSort(value: string): value is SchoolSort {
  return value === "newest" || value === "name" || value === "price";
}
function isSchoolAdminSort(value: string): value is SchoolAdminSort {
  return ["newest", "oldest", "name-asc", "name-desc", "theory-price-asc", "theory-price-desc",
    "practice-price-asc", "practice-price-desc"].includes(value);
}
type Membership = {
  id: string; status: string; requestedBy: string; canRespond: boolean;
  school: { slug: string; name: string };
  instructor: { slug: string; firstName: string; lastName: string };
};
const emptySchool: SchoolData = {
  name: "", shortDescription: "", description: "", city: "", address: "", phone: "", email: "",
  website: "", socialUrls: [], categories: [], theoryFormat: "", theoryPrice: null, practicePrice: null,
  duration: "", transmissions: [], individualSchedule: false
};
const formatLabels: Record<string, string> = { ONLINE: "Онлайн", OFFLINE: "Офлайн", MIXED: "Змішаний" };
const options = ["A", "B", "C", "D", "BE"];
const formatOptions: InstructorDropdownOption<string>[] = Object.entries(formatLabels).map(([value, label]) => ({ value, label }));
const schoolCatalogSortOptions: InstructorDropdownOption<SchoolSort>[] = [
  { value: "newest", label: "Спочатку нові" },
  { value: "name", label: "Назва: А–Я" },
  { value: "price", label: "Спочатку дешевші" }
];
const schoolPageSize = 6;
const maxSchoolPrice = 50000;
const schoolSortOptions: InstructorDropdownOption<SchoolAdminSort>[] = [
  { value: "newest", label: "Спочатку нові" },
  { value: "oldest", label: "Спочатку старі" },
  { value: "name-asc", label: "Назва: А–Я" },
  { value: "name-desc", label: "Назва: Я–А" },
  { value: "theory-price-asc", label: "Теорія: від нижчої ціни" },
  { value: "theory-price-desc", label: "Теорія: від вищої ціни" },
  { value: "practice-price-asc", label: "Практика: від нижчої ціни" },
  { value: "practice-price-desc", label: "Практика: від вищої ціни" }
];

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const data: unknown = await response.json();
  if (!response.ok) {
    throw new Error(data && typeof data === "object" && "error" in data && typeof data.error === "string"
      ? data.error : "Не вдалося виконати запит.");
  }
  return data as T;
}
function send(method: string, data: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
}
function message(error: unknown) {
  return error instanceof Error ? error.message : "Не вдалося виконати запит.";
}
function toForm(school: School): SchoolData {
  return {
    name: school.name, shortDescription: school.shortDescription || "", description: school.description || "",
    city: school.city, address: school.address, phone: school.phone, email: school.email || "",
    website: school.website || "", socialUrls: school.socialUrls, categories: school.categories,
    theoryFormat: school.theoryFormat, theoryPrice: school.theoryPrice, practicePrice: school.practicePrice,
    duration: school.duration || "", transmissions: school.transmissions, individualSchedule: school.individualSchedule
  };
}

export function SchoolCatalog() {
  const [schools, setSchools] = useState<School[]>([]);
  const [filters, setFilters] = useState<SchoolCatalogFilters>({
    search: "", city: "", category: "", categories: [], formats: [], maxPrice: maxSchoolPrice
  });
  const [sort, setSort] = useState<SchoolSort>("newest");
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void request<{ schools: School[] }>("/api/schools", { signal: controller.signal }).then((data) => setSchools(data.schools))
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(message(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!filterOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFilterOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [filterOpen]);

  useEffect(() => {
    if (!filterOpen || !window.matchMedia("(max-width: 760px)").matches) return;
    const body = document.body;
    const scrollY = window.scrollY;
    const previousStyles = {
      position: body.style.position, top: body.style.top, left: body.style.left,
      right: body.style.right, width: body.style.width, overflow: body.style.overflow
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    return () => {
      body.style.position = previousStyles.position;
      body.style.top = previousStyles.top;
      body.style.left = previousStyles.left;
      body.style.right = previousStyles.right;
      body.style.width = previousStyles.width;
      body.style.overflow = previousStyles.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [filterOpen]);

  const cities = useMemo(() => [...new Set(schools.map((school) => school.city))].sort((a, b) => a.localeCompare(b, "uk")), [schools]);
  const filteredSchools = useMemo(() => {
    const search = filters.search.trim().toLocaleLowerCase("uk");
    const matches = schools.filter((school) => {
      const schoolPrice = school.theoryPrice ?? school.practicePrice;
      return (!search || `${school.name} ${school.city} ${school.shortDescription || ""}`.toLocaleLowerCase("uk").includes(search)) &&
        (!filters.city || school.city === filters.city) &&
        (!filters.category || school.categories.includes(filters.category)) &&
        (!filters.categories.length || filters.categories.some((category) => school.categories.includes(category))) &&
        (!filters.formats.length || filters.formats.includes(school.theoryFormat)) &&
        (schoolPrice === null || schoolPrice <= filters.maxPrice);
    });
    return matches.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "uk");
      if (sort === "price") return (a.theoryPrice ?? a.practicePrice ?? Infinity) - (b.theoryPrice ?? b.practicePrice ?? Infinity);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [schools, filters, sort]);
  const pageCount = Math.ceil(filteredSchools.length / schoolPageSize);
  const pageSchools = filteredSchools.slice((page - 1) * schoolPageSize, page * schoolPageSize);
  const updateFilters = (update: Partial<SchoolCatalogFilters>) => {
    setFilters((current) => ({ ...current, ...update }));
    setPage(1);
  };
  const toggleValue = (values: string[], value: string) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
  const submitFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilterOpen(false);
  };
  const clearFilters = () => {
    updateFilters({ search: "", city: "", category: "", categories: [], formats: [], maxPrice: maxSchoolPrice });
    setSort("newest");
  };
  const formatPrice = (price: number | null) => price === null ? "За запитом" : `${new Intl.NumberFormat("uk-UA").format(price)} грн`;
  const openFilters = () => {
    if (window.matchMedia("(max-width: 760px)").matches) setFilterOpen(true);
    else document.getElementById("school-filters")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return <main className="ins-main ins-school-page">
    <section className="ins-school-hero">
      <div className="ins-school-hero-art" aria-hidden="true"><span /><i /><b /></div>
      <div className="ins-school-hero-copy">
        <div className="ins-school-hero-top">
          <button className="ins-school-eyebrow" type="button" onClick={() => searchRef.current?.focus()}>
            <span aria-hidden="true">⌖</span> Знайдіть автошколу поруч
          </button>
          <a className="ins-school-my-link" href={instructorPath("/instructors/schools/mine")}>Мої автошколи <span aria-hidden="true">↗</span></a>
        </div>
        <h1>Автошколи <span>України</span></h1>
        <p>Обирайте серед перевірених автошкіл, порівнюйте умови та починайте свій шлях до водійського посвідчення.</p>
      </div>
      <div className="ins-school-search">
        <label className="ins-school-search-text">
          <span className="ins-sr-only">Пошук автошколи</span>
          <span aria-hidden="true">⌕</span>
          <input ref={searchRef} value={filters.search} onChange={(event) => updateFilters({ search: event.target.value })}
            placeholder="Пошук за назвою або містом…" />
        </label>
        <InstructorDropdown label="Місто" placeholder="Усі міста"
          options={cities.map((city) => ({ value: city, label: city }))} value={filters.city}
          onChange={(value) => updateFilters({ city: value })} />
        <InstructorDropdown label="Категорія" placeholder="Усі категорії"
          options={options.map((category) => ({ value: category, label: category }))} value={filters.category}
          onChange={(value) => updateFilters({ category: value, categories: [] })} />
        <button className="ins-button ins-button--primary ins-school-filter-toggle" type="button" onClick={openFilters}>
          <span aria-hidden="true">☷</span> Фільтри
        </button>
      </div>
    </section>

    <section className="ins-school-results" id="school-results" ref={resultsRef} aria-labelledby="ins-school-results-title">
      {filterOpen && <button className="ins-filter-scrim ins-school-filter-scrim" type="button" aria-label="Закрити фільтри" onClick={() => setFilterOpen(false)} />}
      <form id="school-filters" className={`ins-filters ins-school-filters${filterOpen ? " is-open" : ""}`} onSubmit={submitFilters}>
        <div className="ins-filters-heading">
          <div><p className="ins-eyebrow">Пошук</p><h3>Фільтри</h3></div>
          <button className="ins-icon-button ins-filter-close" type="button" aria-label="Закрити фільтри" onClick={() => setFilterOpen(false)}>×</button>
        </div>
        <InstructorDropdown label="Місто" placeholder="Усі міста"
          options={cities.map((city) => ({ value: city, label: city }))} value={filters.city}
          onChange={(value) => updateFilters({ city: value })} />
        <fieldset className="ins-filter-group">
          <legend>Категорія</legend>
          <div className="ins-choice-list">
            {options.map((category) => <label className="ins-check" key={category}>
              <input type="checkbox" checked={filters.categories.includes(category)}
                onChange={() => updateFilters({ category: "", categories: toggleValue(filters.categories, category) })} />
              <span>{category}</span>
            </label>)}
          </div>
        </fieldset>
        <fieldset className="ins-filter-group">
          <legend>Форма навчання</legend>
          <div className="ins-choice-list">
            {Object.entries(formatLabels).map(([value, label]) => <label className="ins-check" key={value}>
              <input type="checkbox" checked={filters.formats.includes(value)}
                onChange={() => updateFilters({ formats: toggleValue(filters.formats, value) })} />
              <span>{label}</span>
            </label>)}
          </div>
        </fieldset>
        <label className="ins-field ins-school-price-filter">
          <span>Ціна курсу: до {new Intl.NumberFormat("uk-UA").format(filters.maxPrice)} грн</span>
          <input type="range" min="0" max={maxSchoolPrice} step="500" value={filters.maxPrice}
            onChange={(event) => updateFilters({ maxPrice: Number(event.target.value) })} />
          <span className="ins-school-price-range"><span>від 0</span><span>до 50 000</span></span>
        </label>
        <div className="ins-filter-actions">
          <button className="ins-text-button" type="button" onClick={clearFilters}>Очистити</button>
          <button className="ins-button ins-button--primary ins-filter-apply" type="submit">Застосувати</button>
        </div>
      </form>

      <div className="ins-school-list">
        <div className="ins-school-list-heading">
          <div>
            <p className="ins-school-count">{loading ? "Завантажуємо автошколи…" : `Знайдено: ${filteredSchools.length} ${filteredSchools.length === 1 ? "автошкола" : filteredSchools.length >= 2 && filteredSchools.length <= 4 ? "автошколи" : "автошкіл"}`}</p>
            <h2 id="ins-school-results-title">Оберіть свою автошколу</h2>
          </div>
          <InstructorDropdown label="Сортувати" placeholder="Спочатку нові" options={schoolCatalogSortOptions}
            value={sort} onChange={(value) => { if (isSchoolSort(value)) { setSort(value); setPage(1); } }} allowEmpty={false} />
        </div>
        {loading ? <div className="ins-empty-state" role="status">Завантажуємо автошколи…</div>
          : error ? <div className="ins-empty-state" role="alert">{error}</div>
            : filteredSchools.length ? <>
              <div className="ins-school-grid">
                {pageSchools.map((school) => {
                  const profileUrl = instructorPath(`/instructors/schools/${school.slug}`);
                  const photo = school.photoUrls[0] || school.logoUrl;
                  return <article className="ins-card ins-school-card" key={school.slug}>
                    <a className="ins-card-photo ins-school-photo" href={profileUrl} aria-label={`Переглянути ${school.name}`}>
                      {photo ? <img src={photo} alt="" loading="lazy" /> :
                        <div className="ins-school-photo-placeholder" aria-hidden="true">
                          <svg viewBox="0 0 160 72" focusable="false">
                            <path d="M20 48h8l10-20c2-4 5-6 10-6h48c5 0 9 2 12 6l12 20h12a6 6 0 0 1 6 6v6H14v-6a6 6 0 0 1 6-6Z" />
                            <path d="m43 28-8 17h36V27H48c-2 0-4 0-5 1Zm34-1v18h39l-10-16c-1-1-3-2-5-2H77Z" />
                            <circle cx="42" cy="59" r="9" /><circle cx="117" cy="59" r="9" />
                          </svg>
                          <span>{school.categories.join(" · ")}</span><b>ROADWISE</b>
                        </div>}
                      <span className="ins-school-badge"><span aria-hidden="true">✦</span> Перевірена</span>
                    </a>
                    <div className="ins-card-body ins-school-card-body">
                      <h3 className="ins-card-title"><a href={profileUrl}>{school.name}</a></h3>
                      <p className="ins-school-location"><span aria-hidden="true">⌖</span>{school.city}{school.address ? ` · ${school.address}` : ""}</p>
                      {school.shortDescription && <p className="ins-school-description">{school.shortDescription}</p>}
                      <div className="ins-school-tags">{school.categories.map((category) => <span key={category}>{category}</span>)}</div>
                      <ul className="ins-school-details">
                        <li><span aria-hidden="true">▣</span> {school.theoryFormat ? formatLabels[school.theoryFormat] : "Формат за запитом"}</li>
                        <li><span aria-hidden="true">◷</span> Теорія: {formatPrice(school.theoryPrice)}</li>
                        {school.practicePrice !== null && <li><span aria-hidden="true">↗</span> Практика: {formatPrice(school.practicePrice)}</li>}
                      </ul>
                      <a className="ins-button ins-button--primary ins-school-details-link" href={profileUrl}>Детальніше <span aria-hidden="true">→</span></a>
                    </div>
                  </article>;
                })}
              </div>
              {pageCount > 1 && <nav className="ins-school-pagination" aria-label="Сторінки автошкіл">
                <button className="ins-school-page-button" type="button" disabled={page === 1} aria-label="Попередня сторінка" onClick={() => setPage((current) => current - 1)}>‹</button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) =>
                  <button className={`ins-school-page-button${page === pageNumber ? " is-active" : ""}`} type="button"
                    aria-current={page === pageNumber ? "page" : undefined} key={pageNumber} onClick={() => setPage(pageNumber)}>{pageNumber}</button>)}
                <button className="ins-school-page-button" type="button" disabled={page === pageCount} aria-label="Наступна сторінка" onClick={() => setPage((current) => current + 1)}>›</button>
              </nav>}
            </> : <div className="ins-empty-state">
              <span aria-hidden="true">⌕</span><h3>Автошкіл не знайдено</h3>
              <p>Змініть місто або послабте фільтри, щоб побачити інші варіанти.</p>
              <button className="ins-text-button" type="button" onClick={clearFilters}>Очистити фільтри</button>
            </div>}
      </div>
    </section>
  </main>;
}

export function Memberships() {
  const { session } = useInstructorAuth();
  const [items, setItems] = useState<Membership[]>([]);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!session?.authenticated) return;
    const controller = new AbortController();
    void request<{ memberships: Membership[] }>("/api/memberships", { signal: controller.signal })
      .then((data) => setItems(data.memberships))
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(message(err)); });
    return () => controller.abort();
  }, [session?.authenticated, revision]);
  async function act(id: string, status?: string) {
    setError("");
    try {
      await request(`/api/memberships/${id}`, status ? send("PATCH", { status }) : { method: "DELETE" });
      setRevision((value) => value + 1);
    } catch (err) { setError(message(err)); }
  }
  if (!session?.authenticated) return null;
  return <section className="ins-form-section"><h2>Заявки та зв’язки</h2>
    {error && <p role="alert">{error}</p>}
    {!items.length && <p>Заявок і зв’язків поки немає.</p>}
    {items.map((item) => <article className="ins-admin-card" key={item.id}>
      <p>{item.instructor.firstName} {item.instructor.lastName} · {item.school.name}</p>
      <p>{item.status === "PENDING" ? "Очікує підтвердження" : statusLabel(item.status)}</p>
      {item.canRespond && <><button className="ins-button ins-button--primary" type="button" onClick={() => void act(item.id, "ACCEPTED")}>Підтвердити</button>{" "}
        <button className="ins-button ins-button--outline" type="button" onClick={() => void act(item.id, "REJECTED")}>Відхилити</button>{" "}</>}
      <button className="ins-button ins-button--outline" type="button" onClick={() => void act(item.id)}>Видалити</button>
    </article>)}
  </section>;
}

export function MySchools() {
  const { session } = useInstructorAuth();
  const [schools, setSchools] = useState<School[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!session?.authenticated) return;
    const controller = new AbortController();
    void request<{ schools: School[] }>("/api/schools/mine", { signal: controller.signal }).then((data) => setSchools(data.schools))
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(message(err)); });
    return () => controller.abort();
  }, [session?.authenticated]);
  if (!session?.authenticated) return <main className="ins-main ins-content"><InstructorLogin /></main>;
  return (
    <main className="ins-main ins-content">
      <div className="flex gap-8 justify-between items-center mb-6">
        <h1>Мої автошколи</h1>
        <a className="ins-button ins-button--primary" href={instructorPath("/instructors/schools/new")}>Додати автошколу</a>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-col gap-3 mb-5">
        {schools.map((school) => <article className="ins-admin-card" key={school.id}>
          <h2>{school.name || statusLabel("DRAFT")}</h2><p>Модерація: {statusLabel(school.moderationStatus || "")} · Публікація: {statusLabel(school.publicationStatus || "")}</p>
          {school.moderationNote && <p className="ins-form-notice" role="note"><strong>Коментар модератора:</strong> {school.moderationNote}</p>}
          <a className="ins-button ins-button--outline" href={instructorPath(`/instructors/schools/edit/${school.id}`)}>Редагувати</a>
        </article>)}
      </div>
      <Memberships />
    </main>
  );
}

export function SchoolEditor({ id }: { id?: string }) {
  const { session } = useInstructorAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [form, setForm] = useState<SchoolData>(emptySchool);
  const [socials, setSocials] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!session?.authenticated || !id) return;
    const controller = new AbortController();
    void request<{ schools: School[] }>("/api/schools/mine", { signal: controller.signal }).then((data) => {
      const current = data.schools.find((item) => item.id === id);
      if (!current) throw new Error("Анкету не знайдено.");
      setSchool(current); setForm(toForm(current)); setSocials(current.socialUrls.join("\n"));
    }).catch((err: unknown) => { if (!controller.signal.aborted) setError(message(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session?.authenticated, id]);
  function set<K extends keyof SchoolData>(key: K, value: SchoolData[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function toggle(key: "categories" | "transmissions", value: string) {
    setForm((current) => ({ ...current, [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value] }));
  }
  async function save(action: "draft" | "submit" | "hide" | "publish") {
    setBusy(true); setError(""); setNotice("");
    try {
      const payload = { ...form, socialUrls: socials.split("\n").map((item) => item.trim()).filter(Boolean) };
      const initial = school
        ? await request<{ school: School }>(`/api/schools/${school.id}`, send("PUT", { action: action === "draft" || action === "submit" ? "save" : action, school: payload }))
        : await request<{ school: School }>("/api/schools", send("POST", { action: "draft", school: payload }));
      setSchool(initial.school);
      if (logo) {
        if (initial.school.logoUrl) await request(initial.school.logoUrl, { method: "DELETE" });
        await request(`/api/schools/${initial.school.id}/images?kind=logo`, { method: "POST", headers: { "Content-Type": logo.type }, body: logo });
        setLogo(null);
      }
      for (const photo of photos) {
        await request(`/api/schools/${initial.school.id}/images?kind=gallery`, { method: "POST", headers: { "Content-Type": photo.type }, body: photo });
      }
      setPhotos([]);
      if (action === "submit") {
        await request(`/api/schools/${initial.school.id}`, send("PUT", { action: "submit", school: payload }));
      }
      const updated = await request<{ schools: School[] }>("/api/schools/mine");
      const current = updated.schools.find((item) => item.id === initial.school.id);
      if (current) setSchool(current);
      setNotice(action === "submit" ? "Анкету збережено та надіслано на модерацію, якщо це перша публікація." : "Анкету збережено.");
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }
  async function remove(url: string) {
    setBusy(true); setError("");
    try {
      await request(url, { method: "DELETE" });
      setSchool((current) => current && ({ ...current, logoUrl: current.logoUrl === url ? "" : current.logoUrl, photoUrls: current.photoUrls.filter((item) => item !== url) }));
    } catch (err) { setError(message(err)); } finally { setBusy(false); }
  }
  if (!session?.authenticated) return <main className="ins-main ins-content"><InstructorLogin /></main>;
  if (loading) return <main className="ins-main ins-content" role="status">Завантажуємо анкету…</main>;
  if (id && !school) return <main className="ins-main ins-content" role="alert">{error || "Анкету не знайдено."}</main>;
  return <main className="ins-main ins-content"><h1>{school ? "Редагувати автошколу" : "Додати автошколу"}</h1>
    <form className="ins-register-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void save("submit"); }}>
      <section className="ins-form-section"><h2>1. Основна інформація</h2><div className="ins-form-grid">
        <label className="ins-field">Назва<input maxLength={120} value={form.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label className="ins-field">Місто<input maxLength={80} value={form.city} onChange={(e) => set("city", e.target.value)} /></label>
        <label className="ins-field">Адреса<input maxLength={250} value={form.address} onChange={(e) => set("address", e.target.value)} /></label>
        <label className="ins-field">Телефон<PhoneInput required value={form.phone} onChange={(value) => set("phone", value)} /></label>
        <label className="ins-field">Email<input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></label>
        <label className="ins-field">Сайт (HTTPS)<input type="url" value={form.website} onChange={(e) => set("website", e.target.value)} /></label>
        <label className="ins-field ins-field--full">Соціальні мережі (по одному HTTPS-посиланню в рядку)<textarea value={socials} onChange={(e) => setSocials(e.target.value)} /></label>
        <label className="ins-field ins-field--full">Короткий опис<textarea maxLength={300} value={form.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} /></label>
        <label className="ins-field ins-field--full">Повний опис<textarea maxLength={4000} value={form.description} onChange={(e) => set("description", e.target.value)} /></label>
      </div></section>
      <section className="ins-form-section"><h2>2. Умови навчання</h2>
        <fieldset className="ins-form-fieldset"><legend>Категорії</legend><div className="ins-form-categories">{options.map((item) => <label className="ins-check" key={item}><input type="checkbox" checked={form.categories.includes(item)} onChange={() => toggle("categories", item)} /><span>{item}</span></label>)}</div></fieldset>
        <div className="ins-form-grid">
          <InstructorDropdown label="Формат теорії" placeholder="Оберіть формат" options={formatOptions} value={form.theoryFormat} onChange={(value) => set("theoryFormat", value)} />
          <label className="ins-field">Вартість теорії, грн<input type="number" min="0" max="10000000" value={form.theoryPrice ?? ""} onChange={(e) => set("theoryPrice", e.target.value === "" ? null : Number(e.target.value))} /></label>
          <label className="ins-field">Вартість практики, грн<input type="number" min="0" max="10000000" value={form.practicePrice ?? ""} onChange={(e) => set("practicePrice", e.target.value === "" ? null : Number(e.target.value))} /></label>
          <label className="ins-field">Тривалість навчання<input maxLength={100} value={form.duration} onChange={(e) => set("duration", e.target.value)} /></label>
        </div>
        <fieldset className="ins-form-fieldset !mt-1"><legend>Тип КПП</legend><div className="ins-form-categories">{["Механіка", "Автомат"].map((item) => <label className="ins-check" key={item}><input type="checkbox" checked={form.transmissions.includes(item)} onChange={() => toggle("transmissions", item)} /><span>{item}</span></label>)}</div></fieldset>
        <label className="ins-check"><input type="checkbox" checked={form.individualSchedule} onChange={(e) => set("individualSchedule", e.target.checked)} /><span>Індивідуальний графік</span></label>
      </section>
      <section className="ins-form-section"><h2>3. Логотип і галерея</h2><p>JPEG, PNG або WebP, до 3 МБ кожне; до чотирьох фото галереї.</p>
        {[school?.logoUrl, ...(school?.photoUrls || [])].filter((url): url is string => Boolean(url)).map((url) => <div key={url}><img src={url} alt="Фото автошколи" width="140" /><button type="button" className="ins-button ins-button--outline" disabled={busy} onClick={() => void remove(url)}>Видалити фото</button></div>)}
        <label className="ins-field">Логотип<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
          const file = e.target.files?.[0] || null;
          if (file && (file.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
            setError("Логотип має бути JPEG, PNG або WebP до 3 МБ."); setLogo(null); e.target.value = ""; return;
          }
          setError(""); setLogo(file);
        }} /></label>
        <label className="ins-field mt-2">Фото автошколи, класів або автомобілів<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => {
          const selected = Array.from(e.target.files || []);
          if (selected.length + (school?.photoUrls.length || 0) > 4 || selected.some((file) =>
            file.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
            setError("Додай до чотирьох фото у форматі JPEG, PNG або WebP, до 3 МБ кожне."); setPhotos([]); e.target.value = ""; return;
          }
          setError(""); setPhotos(selected);
        }} /></label>
      </section>
      <section className="ins-form-section"><h2>4. Перевірка та публікація</h2>
        <p><strong>{form.name || "Назва автошколи"}</strong> · {form.city || "Місто"} · {form.address || "Адреса"}</p>
        <p>{form.shortDescription}</p><p>Категорії: {form.categories.join(", ") || "не обрано"} · {formatLabels[form.theoryFormat] || "Формат не обрано"}</p>
        <p>Обов’язкові: назва, місто, адреса, телефон, категорії та формат навчання.</p>
        {school && <p>Модерація: {statusLabel(school.moderationStatus || "")} · Публікація: {statusLabel(school.publicationStatus || "")}</p>}
        {school?.moderationNote && <p className="ins-form-notice" role="note"><strong>Коментар модератора:</strong> {school.moderationNote}</p>}
        {error && <p className="ins-form-error" role="alert">{error}</p>}
        {notice && <p className="ins-form-notice" role="status">{notice}</p>}
        <button className="ins-button ins-button--primary mt-4" type="submit" disabled={busy}>Зберегти та надіслати</button>{" "}
        <button className="ins-button ins-button--outline" type="button" disabled={busy} onClick={() => void save("draft")}>Зберегти чернетку</button>{" "}
        {school?.moderationStatus === "APPROVED" && <button className="ins-button ins-button--outline" type="button" disabled={busy} onClick={() => void save(school.publicationStatus === "PUBLISHED" ? "hide" : "publish")}>{school.publicationStatus === "PUBLISHED" ? "Приховати" : "Опублікувати"}</button>}
      </section>
    </form>
  </main>;
}

export function SchoolProfile({ slug }: { slug: string }) {
  const { session } = useInstructorAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void request<{ school: School }>(`/api/schools/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((data) => setSchool(data.school))
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(message(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [slug]);
  async function ask() {
    setError(""); setNotice("");
    try {
      const { instructor } = await request<{ instructor: { slug: string } }>("/api/instructors/me");
      await request("/api/memberships", send("POST", { requestedBy: "INSTRUCTOR", instructorSlug: instructor.slug, schoolSlug: slug }));
      setNotice("Заявку надіслано автошколі.");
    } catch (err) { setError(message(err)); }
  }
  if (loading) return <main className="ins-main ins-content" role="status">Завантажуємо автошколу…</main>;
  if (!school) return <main className="ins-main ins-content" role="alert">{error || "Автошколу не знайдено."}</main>;
  return <main className="ins-main ins-content">
    <a className="ins-back-link" href={instructorPath("/instructors/schools")}>← Усі автошколи</a>
    <section className="ins-profile-section">
      {school.logoUrl && <img src={school.logoUrl} alt="" width="180" />}
      <h1>{school.name}</h1><p>{school.city} · {school.address}</p><p>{school.shortDescription}</p>
      <p>{school.description}</p><p>Телефон: <a href={`tel:${school.phone}`}>{school.phone}</a></p>
      {school.email && <p>Email: <a href={`mailto:${school.email}`}>{school.email}</a></p>}
      {school.website && <p><a href={school.website} target="_blank" rel="noreferrer">Сайт автошколи</a></p>}
      {school.socialUrls.map((url) => <p key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></p>)}
      <p>Категорії: {school.categories.join(", ")}</p><p>Теорія: {formatLabels[school.theoryFormat]}</p>
      {school.theoryPrice !== null && <p>Вартість теорії: {school.theoryPrice} грн</p>}
      {school.practicePrice !== null && <p>Вартість практики: {school.practicePrice} грн</p>}
      {school.duration && <p>Тривалість: {school.duration}</p>}
      {school.transmissions.length > 0 && <p>КПП: {school.transmissions.join(", ")}</p>}
      {school.individualSchedule && <p>Можливий індивідуальний графік</p>}
      <div className="ins-profile-car-gallery">{school.photoUrls.map((url) => <img src={url} key={url} alt="Фото автошколи" />)}</div>
    </section>
    <section className="ins-profile-section"><h2>Інструктори автошколи</h2>
      {school.instructors?.length ? school.instructors.map((item) => <p key={item.slug}>
        <a href={instructorPath(`/instructor/${item.slug}`)}>{item.firstName} {item.lastName} · {item.city}</a></p>) : <p>Підтверджених інструкторів поки немає.</p>}
      {session?.authenticated && <button className="ins-button ins-button--outline" type="button" onClick={() => void ask()}>Подати заявку інструктора до школи</button>}
      {!session?.authenticated && <a href={instructorPath("/instructors/register")}>Увійти, щоб подати заявку</a>}
      {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    </section>
  </main>;
}

export function SchoolInvite({ instructorSlug }: { instructorSlug: string }) {
  const { session } = useInstructorAuth();
  const [schools, setSchools] = useState<School[]>([]);
  const [selected, setSelected] = useState("");
  const [messageText, setMessageText] = useState("");
  useEffect(() => {
    if (!session?.authenticated) return;
    const controller = new AbortController();
    void request<{ schools: School[] }>("/api/schools/mine", { signal: controller.signal })
      .then((data) => setSchools(data.schools.filter((school) => school.moderationStatus === "APPROVED" && school.publicationStatus === "PUBLISHED")))
      .catch((err: unknown) => { if (!controller.signal.aborted) setMessageText(message(err)); });
    return () => controller.abort();
  }, [session?.authenticated]);
  async function invite() {
    setMessageText("");
    try {
      await request("/api/memberships", send("POST", { requestedBy: "SCHOOL", schoolSlug: selected, instructorSlug }));
      setMessageText("Заявку надіслано інструктору.");
    } catch (err) { setMessageText(message(err)); }
  }
  if (!schools.length) return messageText ? <p role="alert">{messageText}</p> : null;
  return <div><InstructorDropdown label="Автошкола" placeholder="Оберіть автошколу" options={schools.map((school) => ({ value: school.slug, label: school.name }))} value={selected} onChange={setSelected} /><button className="ins-button ins-button--outline" disabled={!selected} type="button" onClick={() => void invite()}>Запросити інструктора до автошколи</button>
    {messageText && <p role="status">{messageText}</p>}</div>;
}

export function SchoolAdmin() {
  const [key, setKey] = useState("");
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<SchoolModerationStatus>("PENDING");
  const [sort, setSort] = useState<SchoolAdminSort>("newest");
  const [page, setPage] = useState(1);
  const [schools, setSchools] = useState<School[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<SchoolAdminResult["counts"] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ status, page: String(page), sort });
    setLoading(true);
    setError("");
    void request<SchoolAdminResult>(`/api/admin/schools?${params}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then((data) => { setSchools(data.schools); setTotal(data.total); setCounts(data.counts); })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(message(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, status, page, sort, revision]);
  async function moderate(school: School, nextStatus?: "APPROVED" | "REJECTED") {
    setError("");
    try {
      await request(`/api/admin/schools/${school.id}`, {
        ...send("PATCH", {
          ...(nextStatus ? { status: nextStatus } : {}),
          moderationNote: notes[school.id] ?? school.moderationNote ?? ""
        }), headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
      });
      if (status !== "ALL" && schools.length === 1 && page > 1) setPage((value) => value - 1);
      else setRevision((value) => value + 1);
    } catch (err) { setError(message(err)); }
  }
  return <main className="ins-main ins-content ins-admin">
    <div className="ins-admin-heading">
      <h1>Модерація автошкіл</h1>
      <a className="ins-button ins-button--outline" href={instructorPath("/instructors/admin")}>Модерація інструкторів</a>
    </div>
    {!token ? <form className="ins-admin-login" onSubmit={(e) => { e.preventDefault(); setToken(key); setKey(""); }}>
      <label className="ins-field">Пароль адміністратора<input type="password" autoComplete="current-password" value={key} onChange={(e) => setKey(e.target.value)} required /></label>
      <button className="ins-button ins-button--primary">Увійти</button>
    </form> : <>
      <div className="ins-admin-heading ins-admin-school-actions">
        {/* <button type="button" className="ins-button ins-button--outline" onClick={() => { setToken(""); setSchools([]); setCounts(null); }}>Вийти</button> */}

        <div className="ins-admin-tabs" aria-label="Статус автошкіл">
          {([
            ["ALL", "Всі"], ["PENDING", "На модерації"], ["APPROVED", "Схвалені"], ["REJECTED", "Відхилені"]
          ] as const).map(([value, label]) => <button key={value} type="button"
            className={`ins-button ${status === value ? "ins-button--primary" : "ins-button--outline"}`}
            aria-pressed={status === value} onClick={() => {
              if (status !== value) { setStatus(value); setPage(1); setSchools([]); }
            }}>{label}{counts && ` (${counts[value]})`}</button>)}
        </div>
        <InstructorDropdown className="ins-admin-sort" label="Сортування" placeholder="Оберіть порядок" options={schoolSortOptions} value={sort} onChange={(value) => {
          if (isSchoolAdminSort(value)) {
            setSort(value); setPage(1); setSchools([]);
          }
        }} allowEmpty={false} />
      </div>
      {loading && <p role="status">Завантажуємо автошколи…</p>}
      {!loading && !error && !schools.length && <p>Автошкіл із цим статусом немає.</p>}
      {!loading && schools.map((school) => <article className="ins-admin-card" key={school.id}>
        <h2>{school.name}</h2><p>{school.city} · {school.address} · {school.phone}</p>
        <p>Статус: {statusLabel(school.moderationStatus || "")} · {statusLabel(school.publicationStatus || "")}</p>
        <p>{school.shortDescription}</p><p>{school.description}</p><p>Категорії: {school.categories.join(", ")} · {formatLabels[school.theoryFormat]}</p>
        <p>{school.email} {school.website} {school.socialUrls.join(" ")}</p>
        <p>Ціни: теорія {school.theoryPrice ?? "—"} / практика {school.practicePrice ?? "—"} · {school.duration}</p>
        {school.logoUrl && <img src={school.logoUrl} alt="Логотип автошколи" width="100" />}
        {school.photoUrls.map((url) => <img key={url} src={url} alt="Фото автошколи" width="140" />)}
        <label className="ins-field ins-admin-note">Приватний коментар власнику<textarea
          maxLength={1000} rows={3}
          value={notes[school.id] ?? school.moderationNote ?? ""}
          onChange={(event) => setNotes((current) => ({ ...current, [school.id]: event.target.value }))}
          placeholder="Поясни, що потрібно виправити. Коментар бачить лише власник і адміністратори."
        /></label>
        <button type="button" className="ins-button ins-button--outline" onClick={() => void moderate(school)}>Зберегти коментар</button>
        {(school.moderationStatus === "PENDING" || school.moderationStatus === "REJECTED") && <>
          <button type="button" className="ins-button ins-button--primary" onClick={() => void moderate(school, "APPROVED")}>{school.moderationStatus === "REJECTED" ? "Схвалити повторно" : "Схвалити"}</button>{" "}
          {school.moderationStatus === "PENDING" && <button type="button" className="ins-button ins-button--outline" onClick={() => void moderate(school, "REJECTED")}>Відхилити з коментарем</button>}
        </>}
      </article>)}
      {total > 20 && <div className="ins-admin-pagination">
        <button type="button" className="ins-button ins-button--outline" disabled={page === 1 || loading} onClick={() => setPage((value) => value - 1)}>Назад</button>
        <span>Сторінка {page} з {Math.ceil(total / 20)}</span>
        <button type="button" className="ins-button ins-button--outline" disabled={page * 20 >= total || loading} onClick={() => setPage((value) => value + 1)}>Далі</button>
      </div>}
    </>}
    {error && <p role="alert">{error}</p>}
  </main>;
}
