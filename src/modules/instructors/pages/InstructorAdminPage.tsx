import { useEffect, useState, type FormEvent } from "react";
import { claimInstructor, getAdminInstructors, updateInstructorModeration, type AdminInstructor, type AdminInstructorPage, type AdminInstructorSort, type AdminInstructorStatus, type InstructorStatus } from "../services/instructorService";
import { instructorPath, setInstructorMetadata } from "../routes";
import { statusLabel } from "../statusLabels";

const statuses: { value: AdminInstructorStatus; label: string }[] = [
  { value: "ALL", label: "Всі" },
  { value: "PENDING", label: "На модерації" },
  { value: "APPROVED", label: "Активні" },
  { value: "DEACTIVATED", label: "Деактивовані" },
  { value: "REJECTED", label: "Відхилені" }
];

function AdminPhoto({ url, token, alt }: { url: string; token: string; alt: string }) {
  const [src, setSrc] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    setSrc("");
    setError(false);
    void fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Не вдалося завантажити фото.");
        return response.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, token]);

  if (error) return <p role="alert">Не вдалося завантажити фото.</p>;
  return src ? <a href={src} target="_blank" rel="noreferrer"><img src={src} alt={alt} /></a> : <p>Завантаження фото…</p>;
}

function InstructorDetails({ instructor, token }: { instructor: AdminInstructor; token: string }) {
  return (
    <div className="ins-admin-details">
      <p><strong>Телефон:</strong> {instructor.phone} {instructor.email && <>· <strong>Email:</strong> {instructor.email}</>}</p>
      <p><strong>Райони:</strong> {instructor.districts.join(", ")} · <strong>Категорії:</strong> {instructor.categories.join(", ")}</p>
      <p><strong>Досвід:</strong> {instructor.experienceYears} років · <strong>Автомобіль:</strong> {instructor.carMake} {instructor.carModel}, {instructor.carYear}, {instructor.transmission}</p>
      <p><strong>Заняття:</strong> {instructor.price} грн / {instructor.durationMinutes} хв</p>
      <p><strong>Telegram:</strong> {instructor.telegramUrl || "не вказано"} · <strong>Viber:</strong> {instructor.viberUrl || "не вказано"}</p>
      <p><strong>Опис:</strong> {instructor.description}</p>
      <p><strong>Подано:</strong> {new Date(instructor.createdAt).toLocaleString("uk-UA")}</p>
      <div className="ins-admin-photos">
        {instructor.portraitUrl && <AdminPhoto url={instructor.portraitUrl} token={token} alt="Фото інструктора" />}
        {instructor.carPhotoUrls.map((url, index) => <AdminPhoto key={url} url={url} token={token} alt={`Фото автомобіля ${index + 1}`} />)}
      </div>
    </div>
  );
}

export function InstructorAdminPage() {
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<AdminInstructorStatus>("PENDING");
  const [sort, setSort] = useState<AdminInstructorSort>("newest");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AdminInstructorPage | null>(null);
  const [counts, setCounts] = useState<AdminInstructorPage["counts"] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setInstructorMetadata("Модерація інструкторів | Roadwise", "Панель модерації анкет інструкторів.", "/instructors/admin");
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow";
    document.head.appendChild(robots);
    return () => { robots.remove(); };
  }, []);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void getAdminInstructors(token, status, page, sort, controller.signal).then((data) => {
      setResult(data);
      setCounts(data.counts);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Не вдалося завантажити анкети.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, status, page, sort, revision]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await getAdminInstructors(password, "PENDING", 1, "newest");
      setResult(data);
      setCounts(data.counts);
      setToken(password);
      setPassword("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Не вдалося увійти.");
    } finally {
      setBusy(false);
    }
  }

  async function update(instructor: AdminInstructor, next?: InstructorStatus) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await updateInstructorModeration(token, instructor.id, {
        ...(next ? { status: next } : {}),
        moderationNote: notes[instructor.id] ?? instructor.moderationNote ?? ""
      });
      setExpanded("");
      if (status !== "ALL" && result && result.instructors.length === 1 && page > 1) setPage(page - 1);
      else setRevision((value) => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Не вдалося змінити статус.");
    } finally {
      setBusy(false);
    }
  }

  async function claim(instructor: AdminInstructor) {
    const telegramId = window.prompt("Вкажи Telegram ID власника. Перевір особу перед прив’язкою:");
    if (!telegramId) return;
    setBusy(true);
    setError("");
    try {
      await claimInstructor(token, instructor.id, telegramId);
      setRevision((value) => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Не вдалося призначити власника.");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    setToken("");
    setPassword("");
    setResult(null);
    setCounts(null);
    setNotes({});
    setExpanded("");
    setPage(1);
    setStatus("PENDING");
    setSort("newest");
    setError("");
  }

  return (
    <main className="ins-main ins-content ins-admin">
      <div className="ins-admin-heading">
        <div><p className="ins-eyebrow">Roadwise</p><h1>Модерація інструкторів</h1></div>
        <div className="ins-admin-actions">
          <a className="ins-button ins-button--outline" href={instructorPath("/instructors/schools/admin")}>Модерація автошкіл</a>
          {/* {token && <button className="ins-button ins-button--outline" type="button" onClick={logout}>Вийти</button>} */}
        </div>
      </div>
      {!token ? (
        <form className="ins-admin-login" onSubmit={(event) => void login(event)}>
          <label className="ins-field"><span>Пароль адміністратора</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button className="ins-button ins-button--primary" disabled={busy} type="submit">{busy ? "Вхід…" : "Увійти"}</button>
        </form>
      ) : (
        <>
          <div className="ins-admin-tabs" aria-label="Статус анкет">
            {statuses.map((item) => <button key={item.value} type="button" className={`ins-button ${status === item.value ? "ins-button--primary" : "ins-button--outline"}`} aria-pressed={status === item.value} onClick={() => { if (status !== item.value) { setStatus(item.value); setPage(1); setResult(null); setExpanded(""); } }}>{item.label}{counts && ` (${counts[item.value]})`}</button>)}
          </div>
          <label className="ins-field ins-admin-sort">Сортування
            <select value={sort} onChange={(event) => {
              const value = event.target.value;
              if (value === "newest" || value === "oldest" || value === "name-asc" || value === "name-desc" || value === "price-asc" || value === "price-desc") {
                setSort(value); setPage(1); setResult(null); setExpanded("");
              }
            }}>
              <option value="newest">Спочатку нові</option>
              <option value="oldest">Спочатку старі</option>
              <option value="name-asc">Прізвище: А–Я</option>
              <option value="name-desc">Прізвище: Я–А</option>
              <option value="price-asc">Ціна: від нижчої</option>
              <option value="price-desc">Ціна: від вищої</option>
            </select>
          </label>
          {loading && <p role="status">Завантажуємо анкети…</p>}
          {!loading && !error && result?.instructors.length === 0 && <p>Анкет із цим статусом немає.</p>}
          {!loading && result?.instructors.map((instructor) => (
            <article key={instructor.id} className="ins-admin-card">
              <div className="ins-admin-card-heading">
                <div><h2>{instructor.firstName} {instructor.lastName}</h2><p>{instructor.city} · {instructor.price} грн / {instructor.durationMinutes} хв{status === "ALL" && ` · ${statusLabel(instructor.status)}`}</p></div>
                <button className="ins-button ins-button--outline" type="button" aria-expanded={expanded === instructor.id} onClick={() => setExpanded(expanded === instructor.id ? "" : instructor.id)}>{expanded === instructor.id ? "Згорнути" : "Переглянути"}</button>
              </div>
              {expanded === instructor.id && <InstructorDetails instructor={instructor} token={token} />}
              <label className="ins-field ins-admin-note">Приватний коментар власнику<textarea
                maxLength={1000} rows={3}
                value={notes[instructor.id] ?? instructor.moderationNote ?? ""}
                onChange={(event) => setNotes((current) => ({ ...current, [instructor.id]: event.target.value }))}
                placeholder="Поясни, що потрібно виправити. Коментар бачить лише власник і адміністратори."
              /></label>
              <button className="ins-button ins-button--outline" type="button" disabled={busy}
                onClick={() => void update(instructor)}>Зберегти коментар</button>
              <div className="ins-admin-actions">
                {!instructor.ownerTelegramId && <button className="ins-button ins-button--outline" disabled={busy} type="button" onClick={() => void claim(instructor)}>Прив’язати власника</button>}
                {instructor.status !== "APPROVED" && <button className="ins-button ins-button--primary" disabled={busy} type="button" onClick={() => void update(instructor, "APPROVED")}>{instructor.status === "DEACTIVATED" ? "Активувати" : "Схвалити"}</button>}
                {instructor.status === "APPROVED" && <button className="ins-button ins-button--outline" disabled={busy} type="button" onClick={() => void update(instructor, "DEACTIVATED")}>Деактивувати</button>}
                {instructor.status === "PENDING" && <button className="ins-button ins-button--outline" disabled={busy} type="button" onClick={() => void update(instructor, "REJECTED")}>Відхилити з коментарем</button>}
              </div>
            </article>
          ))}
          {result && result.total > result.limit && <div className="ins-admin-pagination">
            <button type="button" className="ins-button ins-button--outline" disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>Назад</button>
            <span>Сторінка {page} з {Math.ceil(result.total / result.limit)}</span>
            <button type="button" className="ins-button ins-button--outline" disabled={page * result.limit >= result.total || loading} onClick={() => setPage(page + 1)}>Далі</button>
          </div>}
        </>
      )}
      {error && <p className="ins-admin-error" role="alert">{error}</p>}
    </main>
  );
}
