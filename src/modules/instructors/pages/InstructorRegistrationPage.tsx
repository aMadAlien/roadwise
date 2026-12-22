import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { InstructorCategory, Transmission } from "../types";
import { instructorPath, setInstructorMetadata } from "../routes";
import { createInstructor, getOwnInstructor, resubmitOwnInstructor, updateOwnInstructor, type AdminInstructor } from "../services/instructorService";
import { InstructorLogin, useInstructorAuth } from "../components/InstructorAuth";
import { InstructorDropdown, type InstructorDropdownOption } from "../components/InstructorDropdown";
import { PhoneInput } from "../components/PhoneInput";
import { statusLabel } from "../statusLabels";

interface RegistrationValues {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  city: string;
  districts: string;
  experienceYears: string;
  carMake: string;
  carModel: string;
  carYear: string;
  transmission: Transmission | "";
  price: string;
  durationMinutes: string;
  description: string;
  telegramUrl: string;
  viberUrl: string;
  consent: boolean;
}

const emptyValues: RegistrationValues = {
  firstName: "", lastName: "", phone: "", email: "", city: "", districts: "", experienceYears: "",
  carMake: "", carModel: "", carYear: "", transmission: "", price: "", durationMinutes: "60",
  description: "", telegramUrl: "", viberUrl: "", consent: false
};
const categories: InstructorCategory[] = ["A", "B", "C", "D", "BE"];
const transmissionOptions: InstructorDropdownOption<Transmission>[] = [
  { value: "Механіка", label: "Механіка" },
  { value: "Автомат", label: "Автомат" }
];
const durationOptions: InstructorDropdownOption<string>[] = [
  { value: "45", label: "45 хвилин" },
  { value: "60", label: "60 хвилин" },
  { value: "90", label: "90 хвилин" },
  { value: "120", label: "120 хвилин" }
];

function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

function useObjectUrls(files: File[]) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const objectUrls = files.map((file) => URL.createObjectURL(file));
    setUrls(objectUrls);
    return () => objectUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);
  return urls;
}

export function InstructorRegistrationPage() {
  const { session } = useInstructorAuth();
  const [values, setValues] = useState(emptyValues);
  const [existing, setExisting] = useState<AdminInstructor | null>(null);
  const [existingPhotos, setExistingPhotos] = useState<string[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState<InstructorCategory[]>([]);
  const [portrait, setPortrait] = useState<File | null>(null);
  const [carPhotos, setCarPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const submittingRef = useRef(false);
  const portraitInputRef = useRef<HTMLInputElement>(null);
  const carInputRef = useRef<HTMLInputElement>(null);
  const portraitUrl = useObjectUrl(portrait);
  const carPhotoUrls = useObjectUrls(carPhotos);

  useEffect(() => {
    if (!session?.authenticated) return;
    const controller = new AbortController();
    setLoadingProfile(true);
    void getOwnInstructor(controller.signal).then((instructor) => {
      if (!instructor) return;
      setExisting(instructor);
      setExistingPhotos([instructor.portraitUrl, ...instructor.carPhotoUrls].filter(Boolean));
      setSelectedCategories(instructor.categories);
      setValues({
        firstName: instructor.firstName, lastName: instructor.lastName, phone: instructor.phone,
        email: instructor.email || "", city: instructor.city, districts: instructor.districts.join(", "),
        experienceYears: String(instructor.experienceYears), carMake: instructor.carMake,
        carModel: instructor.carModel, carYear: String(instructor.carYear), transmission: instructor.transmission,
        price: String(instructor.price), durationMinutes: String(instructor.durationMinutes),
        description: instructor.description, telegramUrl: instructor.telegramUrl || "",
        viberUrl: instructor.viberUrl || "", consent: true
      });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setErrors(error instanceof Error ? error.message : "Не вдалося завантажити анкету.");
    }).finally(() => { if (!controller.signal.aborted) setLoadingProfile(false); });
    return () => controller.abort();
  }, [session?.authenticated]);

  useEffect(() => {
    setInstructorMetadata(
      "Додати профіль інструктора | Roadwise",
      "Створи профіль інструктора з водіння на Roadwise. Розкажи про свій досвід, автомобіль і умови занять.",
      "/instructors/register"
    );
  }, []);

  const fullName = useMemo(() => `${values.firstName.trim()} ${values.lastName.trim()}`.trim() || "Твоє ім’я", [values.firstName, values.lastName]);
  const set = (key: keyof RegistrationValues, value: string | boolean) => setValues((current) => ({ ...current, [key]: value }));
  const toggleCategory = (category: InstructorCategory) => {
    setSelectedCategories((current) => current.includes(category) ? current.filter((item) => item !== category) : [...current, category]);
  };
  const readImage = (event: ChangeEvent<HTMLInputElement>, target: "portrait" | "car") => {
    const files = Array.from(event.target.files || []);
    if (files.length > (target === "portrait" ? 1 : 4) ||
      files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024)) {
      setErrors("Додай до чотирьох фото автомобіля у форматі JPEG, PNG або WebP, до 3 МБ кожне.");
      event.target.value = "";
      return;
    }
    setErrors("");
    if (target === "portrait") setPortrait(files[0] || null);
    else setCarPhotos(files);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || submitted) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    if (!selectedCategories.length) {
      setErrors("Обери щонайменше одну категорію водіння.");
      return;
    }
    setErrors("");
    submittingRef.current = true;
    setSubmitting(true);
    const formData = new FormData();
    for (const [key, value] of Object.entries(values)) formData.append(key, String(value));
    formData.append("categories", JSON.stringify(selectedCategories));
    if (existing) {
      const replaced = new Set([
        ...(portrait && existing.portraitUrl ? [existing.portraitUrl] : []),
        ...(carPhotos.length ? existing.carPhotoUrls : [])
      ]);
      formData.append("retainedImageIds", JSON.stringify(existingPhotos.filter((url) => !replaced.has(url)).map((url) => url.split("/").pop())));
    }
    if (portrait) formData.append("portrait", portrait);
    for (const photo of carPhotos) formData.append("carPhotos", photo);
    try {
      if (existing) {
        const updated = await updateOwnInstructor(formData);
        setExisting(updated);
        setExistingPhotos([updated.portraitUrl, ...updated.carPhotoUrls].filter(Boolean));
        setPortrait(null);
        setCarPhotos([]);
        if (portraitInputRef.current) portraitInputRef.current.value = "";
        if (carInputRef.current) carInputRef.current.value = "";
        setDirty(false);
        setNotice("Зміни збережено. Статус анкети не змінено.");
      } else {
        await createInstructor(formData);
        setSubmitted(true);
      }
    } catch (error: unknown) {
      setErrors(error instanceof Error ? error.message : "Не вдалося надіслати анкету. Спробуй пізніше.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function resubmit() {
    if (submittingRef.current || dirty || (existing?.status !== "REJECTED" && existing?.status !== "DEACTIVATED")) return;
    submittingRef.current = true;
    setSubmitting(true);
    setErrors("");
    setNotice("");
    try {
      await resubmitOwnInstructor();
      setExisting((current) => current ? { ...current, status: "PENDING" } : current);
      setNotice("Анкету повторно надіслано на модерацію.");
    } catch (error: unknown) {
      setErrors(error instanceof Error ? error.message : "Не вдалося надіслати анкету на модерацію.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!session?.authenticated) return <main className="ins-main ins-content"><InstructorLogin /></main>;
  if (loadingProfile) return <main className="ins-main ins-content" role="status">Завантажуємо анкету…</main>;

  return (
    <main className="ins-main ins-registration-page">
      <div className="ins-content">
        <a className="ins-back-link" href={instructorPath("/instructors")}>← До каталогу інструкторів</a>
        <header className="ins-register-heading">
          <p className="ins-eyebrow">Знайди своїх учнів</p>
          <h1>Профіль <span>інструктора</span></h1>
          <p>Розкажи про свій досвід, автомобіль і умови занять. Розміщення профілю передбачається безкоштовним.</p>
        </header>
        {!existing && !submitted && <p className="ins-form-notice" role="note">
          Профіль інструктора ще не створено. Заповни й надішли форму — профіль буде створено для твого Telegram-акаунта та передано на модерацію. Після схвалення він з’явиться в каталозі.
        </p>}
        <div className="ins-register-layout">
          <form className="ins-register-form" onSubmit={submit} onChangeCapture={() => { if (existing) { setDirty(true); setNotice(""); } }}>
            <fieldset disabled={submitting} style={{ display: "contents" }}>
              <section className="ins-form-section">
                <div className="ins-form-section-heading"><span>01</span><div><h2>Про тебе</h2><p>Контактна інформація та місце роботи.</p></div></div>
                <div className="ins-form-grid">
                  <label className="ins-field">Ім’я<input required maxLength={50} autoComplete="given-name" value={values.firstName} onChange={(event) => set("firstName", event.target.value)} placeholder="Наприклад, Олена" /></label>
                  <label className="ins-field">Прізвище<input required maxLength={50} autoComplete="family-name" value={values.lastName} onChange={(event) => set("lastName", event.target.value)} placeholder="Наприклад, Коваль" /></label>
                  <label className="ins-field">Номер телефону<PhoneInput required value={values.phone} onChange={(value) => set("phone", value)} /></label>
                  <label className="ins-field">Email <span className="ins-optional">необов’язково</span><input type="email" autoComplete="email" value={values.email} onChange={(event) => set("email", event.target.value)} placeholder="name@example.com" /></label>
                  <label className="ins-field">Місто<input required maxLength={80} autoComplete="address-level2" value={values.city} onChange={(event) => set("city", event.target.value)} placeholder="Місто проведення занять" /></label>
                  <label className="ins-field">Райони роботи<span className="ins-optional">Переліч через кому.</span><input required maxLength={160} value={values.districts} onChange={(event) => set("districts", event.target.value)} placeholder="Наприклад, центр, Поділ" /></label>
                  <label className="ins-field">Досвід роботи, років<input required type="number" min="0" max="60" value={values.experienceYears} onChange={(event) => set("experienceYears", event.target.value)} placeholder="5" /></label>
                </div>
              </section>
              <section className="ins-form-section">
                <div className="ins-form-section-heading"><span>02</span><div><h2>Автомобіль і заняття</h2><p>Допоможи учням зрозуміти, як проходитиме практика.</p></div></div>
                <fieldset className="ins-form-fieldset"><legend>Категорії водіння</legend><div className="ins-form-categories">{categories.map((category) => <label className="ins-check" key={category}><input type="checkbox" checked={selectedCategories.includes(category)} onChange={() => toggleCategory(category)} /><span>{category}</span></label>)}</div></fieldset>
                <div className="ins-form-grid">
                  <label className="ins-field">Марка автомобіля<input required maxLength={50} value={values.carMake} onChange={(event) => set("carMake", event.target.value)} placeholder="Toyota" /></label>
                  <label className="ins-field">Модель<input required maxLength={50} value={values.carModel} onChange={(event) => set("carModel", event.target.value)} placeholder="Corolla" /></label>
                  <label className="ins-field">Рік випуску<input required type="number" min="1980" max={new Date().getFullYear() + 1} value={values.carYear} onChange={(event) => set("carYear", event.target.value)} placeholder="2021" /></label>
                  <InstructorDropdown label="Коробка передач" placeholder="Оберіть тип" options={transmissionOptions} value={values.transmission} onChange={(value) => set("transmission", value)} required />
                  <label className="ins-field">Вартість заняття, грн<input required type="number" min="1" max="100000" value={values.price} onChange={(event) => set("price", event.target.value)} placeholder="800" /></label>
                  <InstructorDropdown label="Тривалість заняття" placeholder="Оберіть тривалість" options={durationOptions} value={values.durationMinutes} onChange={(value) => set("durationMinutes", value)} required allowEmpty={false} />
                  <label className="ins-field ins-field--full">Про твій підхід до навчання<textarea required minLength={30} maxLength={1000} rows={5} value={values.description} onChange={(event) => set("description", event.target.value)} placeholder="Кому підійдуть заняття, що ви практикуєте та як будуєте навчання…" /><small>{values.description.length}/1000 символів</small></label>
                </div>
              </section>
              <section className="ins-form-section">
                <div className="ins-form-section-heading"><span>03</span><div><h2>Фото та зв’язок</h2><p>Фото допоможуть учням познайомитися з тобою та автомобілем.</p></div></div>
                <div className="ins-form-grid">
                  <label className="ins-field">Фотографія інструктора<input ref={portraitInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => readImage(event, "portrait")} /><small>Одне зображення, до 3 МБ.</small></label>
                  <label className="ins-field">Фотографії автомобіля<input ref={carInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => readImage(event, "car")} /><small>До чотирьох зображень, до 3 МБ кожне.</small></label>
                  <label className="ins-field">Посилання на Telegram <span className="ins-optional">необов’язково</span><input type="url" value={values.telegramUrl} onChange={(event) => set("telegramUrl", event.target.value)} placeholder="https://t.me/username" /></label>
                  <label className="ins-field">Посилання на Viber <span className="ins-optional">необов’язково</span><input type="url" value={values.viberUrl} onChange={(event) => set("viberUrl", event.target.value)} placeholder="https://..." /></label>
                </div>
                {existingPhotos.length > 0 && <div>
                  <p>Збережені фотографії</p>
                  {existingPhotos.map((url) => <label className="ins-check" key={url}>
                    <input type="checkbox" checked onChange={() => setExistingPhotos((photos) => photos.filter((photo) => photo !== url))} />
                    <span><img src={url} alt="Збережена фотографія" width="100" /> Зберегти фото</span>
                  </label>)}
                </div>}
                <label className="ins-consent"><input required type="checkbox" checked={values.consent} onChange={(event) => set("consent", event.target.checked)} /><span>Погоджуюся на обробку персональних даних і публікацію наданої інформації у профілі інструктора.</span></label>
                {errors && <p className="ins-form-error" role="alert">{errors}</p>}
                {existing && <p>Статус анкети: {statusLabel(existing.status)}</p>}
                {/* {existing?.moderationNote && <p className="ins-form-notice" role="note"><strong>Коментар модератора:</strong> {existing.moderationNote}</p>} */}
                {submitted && <p className="ins-form-notice" role="status">{existing ? "Анкету оновлено." : "Анкету надіслано на модерацію. Після схвалення вона з’явиться в каталозі."}</p>}
                {notice && <p className="ins-form-notice" role="status">{notice}</p>}
                {existing && <p id="ins-moderation-help">{
                  existing.status === "REJECTED" || existing.status === "DEACTIVATED"
                    ? dirty ? "Спочатку збережи зміни, потім надішли анкету на повторну модерацію." : "Надішли збережену анкету на повторну модерацію."
                    : existing.status === "PENDING" ? "Анкета вже на модерації." : existing.status === "APPROVED" ? null : "Повторне надсилання доступне для відхиленої анкети."
                }</p>}
                <div className="ins-form-actions">
                  <button className="ins-button ins-button--primary" type="submit" disabled={submitting || submitted}>{submitting ? "Надсилаємо…" : submitted ? "Збережено" : existing ? "Зберегти зміни" : "Надіслати анкету"} <span aria-hidden="true">→</span></button>
                  {existing && (existing.status === "REJECTED" || existing.status === "DEACTIVATED") && <button className="ins-button ins-button--outline" type="button" disabled={submitting || dirty || (existing.status !== "REJECTED" && existing.status !== "DEACTIVATED")} aria-describedby="ins-moderation-help" onClick={() => void resubmit()}>Надіслати на модерацію</button>}
                </div>
              </section>
            </fieldset>
          </form>
          <div>
            {existing?.moderationNote && <p className="ins-form-error ins-formatted-text !text-sm italic mt-3 !mt-0" role="note"><strong>Коментар модератора:</strong> {existing.moderationNote}</p>}
            <aside className="ins-preview" aria-label="Попередній перегляд профілю">
              <p className="ins-eyebrow">Попередній перегляд</p>
              <div className="ins-preview-card">
                {portraitUrl ? <img className="ins-preview-photo" src={portraitUrl} alt="" /> : <div className="ins-preview-photo ins-preview-placeholder" aria-hidden="true"><span>{fullName.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span></div>}
                <div className="ins-preview-body">
                  <span className="ins-photo-tag">Твій профіль</span>
                  <h3>{fullName}</h3>
                  <p className="ins-card-location">{values.city || "Твоє місто"}{values.districts ? ` · ${values.districts}` : ""}</p>
                  <p className="ins-car-line">{[values.carMake, values.carModel].filter(Boolean).join(" ") || "Твій автомобіль"}{values.carYear ? ` · ${values.carYear}` : ""}</p>
                  <div className="ins-card-tags">{selectedCategories.map((category) => <span key={category}>Категорія {category}</span>)}{values.transmission && <span>{values.transmission}</span>}</div>
                  <p className="ins-preview-price">{values.price ? `${values.price} грн` : "Вартість заняття"} <small>/ {values.durationMinutes} хв</small></p>
                </div>
              </div>
              {carPhotoUrls.length > 0 && <div className="ins-preview-gallery">{carPhotoUrls.map((url) => <img key={url} src={url} alt="Попередній перегляд автомобіля" />)}</div>}
              {
                existing?.status !== "APPROVED" && <p className="ins-preview-disclaimer">Анкету буде опубліковано після перевірки модератором.</p>
              }
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
