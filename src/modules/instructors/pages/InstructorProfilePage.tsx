import { useEffect, useState } from "react";
import { InstructorCTA } from "../components/InstructorCTA";
import { instructorPath, setInstructorMetadata } from "../routes";
import { getInstructorBySlug } from "../services/instructorService";
import type { Instructor } from "../types";
import { SchoolInvite } from "./SchoolPages";

export function InstructorProfilePage({ slug }: { slug: string }) {
  const [instructor, setInstructor] = useState<Instructor | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    void getInstructorBySlug(slug, controller.signal).then(setInstructor).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.error("Не вдалося завантажити профіль інструктора", error);
      setLoadError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    setInstructorMetadata(
      instructor ? `${instructor.firstName} ${instructor.lastName} — інструктор з водіння | Roadwise` : "Профіль не знайдено | Roadwise",
      instructor ? `${instructor.firstName} ${instructor.lastName}, інструктор з водіння у місті ${instructor.city}. Інформація про автомобіль, категорії та умови занять.` : "Переглянь доступні анкети інструкторів з водіння у каталозі Roadwise.",
      `/instructor/${slug}`
    );
  }, [instructor, slug]);

  if (loading) return <main className="ins-not-found" role="status">Завантажуємо анкету…</main>;
  if (loadError) return <main className="ins-not-found" role="alert">Не вдалося завантажити анкету. Спробуй оновити сторінку.</main>;
  if (!instructor) {
    return <main className="ins-not-found"><a className="ins-back-link" href={instructorPath("/instructors")}>← До каталогу</a><h1>Профіль не знайдено</h1><p>Можливо, посилання застаріло. Переглянь доступні анкети в каталозі.</p><a className="ins-button ins-button--primary" href={instructorPath("/instructors")}>Відкрити каталог</a></main>;
  }

  return (
    <main className="ins-main ins-profile-page">
      <div className="ins-content">
        <a className="ins-back-link" href={instructorPath("/instructors")}>← Усі інструктори</a>
        <section className="ins-profile-hero">
          {instructor.portraitUrl
            ? <img className="ins-profile-portrait" src={instructor.portraitUrl} alt={`Портрет інструктора ${instructor.firstName} ${instructor.lastName}`} />
            : <div className="ins-profile-portrait ins-preview-placeholder" aria-hidden="true"><span>{instructor.firstName[0]}{instructor.lastName[0]}</span></div>}
          <div className="ins-profile-intro">
            <p className="ins-eyebrow">Інструктор з водіння</p>
            <h1>{instructor.firstName} {instructor.lastName}</h1>
            <p className="ins-profile-location"><span aria-hidden="true">⌖</span> {instructor.city} · {instructor.districts.join(", ")}</p>
            <div className="ins-card-tags">{instructor.categories.map((category) => <span key={category}>Категорія {category}</span>)}<span>{instructor.transmission}</span></div>
            <p className="ins-experience">{instructor.experienceYears} {instructor.experienceYears === 1 ? "рік" : instructor.experienceYears >= 2 && instructor.experienceYears <= 4 ? "роки" : "років"} досвіду</p>
            {instructor.schools?.map((school) => <p key={school.slug}>Автошкола: <a href={instructorPath(`/instructors/schools/${school.slug}`)}>{school.name}</a></p>)}
          </div>
          <aside className="ins-contact-card">
            <p className="ins-eyebrow">Заняття</p>
            <strong>{instructor.price} <small>грн</small></strong>
            <span>{instructor.durationMinutes} хвилин</span>
            <a className="ins-button ins-button--primary" href={`tel:${instructor.phone}`}>Зателефонувати</a>
            {instructor.telegramUrl && <a className="ins-button ins-button--outline" href={instructor.telegramUrl} target="_blank" rel="noreferrer">Написати в Telegram</a>}
            {instructor.viberUrl && <a className="ins-button ins-button--outline" href={instructor.viberUrl}>Написати у Viber</a>}
          </aside>
        </section>
        <div className="ins-profile-columns">
          <div className="ins-profile-details">
            <section className="ins-profile-section">
              <p className="ins-eyebrow">Підхід до навчання</p><h2>Про заняття</h2><p className="ins-formatted-text">{instructor.description}</p>
            </section>
            <section className="ins-profile-section">
              <p className="ins-eyebrow">Автомобіль для практики</p><h2>{instructor.carMake} {instructor.carModel}</h2>
              <p>{instructor.carYear} рік · {instructor.transmission} · категорії {instructor.categories.join(", ")}</p>
              <div className="ins-profile-car-gallery">{instructor.carPhotoUrls.map((photo) => <img src={photo} alt={`${instructor.carMake} ${instructor.carModel}`} key={photo} loading="lazy" />)}</div>
            </section>
            <section className="ins-profile-section">
              <p className="ins-eyebrow">Де проходять заняття</p><h2>{instructor.city}</h2>
              <div className="ins-card-tags">{instructor.districts.map((district) => <span key={district}>{district}</span>)}</div>
            </section>
          </div>
          <aside className="ins-profile-aside"><span className="ins-aside-icon" aria-hidden="true">✦</span><h2>Перший крок — знайомство</h2><p>Домовся про зручний час і обговори з інструктором свій досвід та цілі навчання.</p><a className="ins-button ins-button--primary" href={`tel:${instructor.phone}`}>Зв’язатися напряму</a></aside>
        </div>
        <SchoolInvite instructorSlug={slug} />
        <InstructorCTA />
      </div>
    </main>
  );
}
