import { useEffect, useMemo, useRef, useState } from "react";
import { InstructorCard } from "../components/InstructorCard";
import { InstructorCTA } from "../components/InstructorCTA";
import { InstructorFAQ } from "../components/InstructorFAQ";
import { InstructorBenefits } from "../components/InstructorBenefits";
import { InstructorFilters } from "../components/InstructorFilters";
import { InstructorSearch } from "../components/InstructorSearch";
import { instructorPath, setInstructorMetadata } from "../routes";
import { filterInstructors, getInstructors, instructorSearchFromParams } from "../services/instructorService";
import type { Instructor, InstructorFilters as Filters, InstructorSearch as SearchValues } from "../types";

const PAGE_SIZE = 6;

function filtersFromSearch(search: SearchValues): Filters {
  return { ...search, district: "", minPrice: "", maxPrice: "", sort: "recommended" };
}

export function InstructorCatalogPage({ onReady }: { onReady: () => void }) {
  const initialSearch = instructorSearchFromParams(new URLSearchParams(window.location.search));
  const catalogRef = useRef<HTMLElement>(null);
  const [search, setSearch] = useState<SearchValues>(initialSearch);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<Filters>(() => filtersFromSearch(initialSearch));
  const results = useMemo(() => filterInstructors(instructors, filters), [instructors, filters]);

  function applySearch(values: SearchValues) {
    const params = new URLSearchParams();
    if (values.city) params.set("city", values.city);
    if (values.category) params.set("category", values.category);
    if (values.transmission) params.set("transmission", values.transmission);
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}#catalog`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history.pushState(null, "", nextUrl);
    }
    setFilters(filtersFromSearch(values));
    setVisibleCount(PAGE_SIZE);
    catalogRef.current?.scrollIntoView();
  }

  useEffect(() => {
    const restoreSearch = () => {
      const restored = instructorSearchFromParams(new URLSearchParams(window.location.search));
      setSearch(restored);
      setFilters(filtersFromSearch(restored));
      setVisibleCount(PAGE_SIZE);
    };
    window.addEventListener("popstate", restoreSearch);
    return () => window.removeEventListener("popstate", restoreSearch);
  }, []);

  useEffect(() => {
    let active = true;
    void getInstructors().then((items) => {
      if (active) setInstructors(items);
    }).catch((error: unknown) => {
      console.error("Не вдалося завантажити інструкторів", error);
      if (active) setLoadError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setInstructorMetadata(
      "Інструктори з водіння — пошук і каталог | Roadwise",
      "Знайди інструктора з водіння у своєму місті: порівнюй автомобілі, коробку передач, категорії та вартість занять.",
      "/instructors"
    );
  }, []);

  useEffect(() => {
    if (!loading) {
      if (window.location.hash === "#catalog") catalogRef.current?.scrollIntoView();
      onReady();
    }
  }, [loading, onReady]);

  useEffect(() => {
    if (!filterOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setFilterOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [filterOpen]);

  return (
    <main className="ins-main">
      <section className="ins-hero">
        <div className="ins-hero-content">
          <a className="ins-back-link" href={instructorPath("/v3/")}>← Roadwise</a>
          <p className="ins-eyebrow"><span className="ins-eyebrow-dot" /> Підготовка починається з довіри</p>
          <h1>Знайди свого <span>інструктора</span> з водіння</h1>
          <p className="ins-hero-lead">Обирай інструктора за містом, автомобілем та умовами навчання. Порівнюй пропозиції та знаходь того, з ким комфортно опановувати водіння.</p>
          <InstructorSearch values={search} onChange={setSearch} onSearch={applySearch} />
          <div className="ins-hero-note"><span aria-hidden="true">✦</span> Спокійний старт у дорозі — з людиною, яка тобі підходить.</div>
        </div>
        <div className="ins-hero-art" aria-hidden="true">
          <div className="ins-art-orbit ins-art-orbit--one" />
          <div className="ins-art-orbit ins-art-orbit--two" />
          {/* <div className="ins-art-road">
            <span />
          </div> */}
          {/* <div className="ins-art-pin"><span>R</span></div> */}
          <div className="ins-art-caption"><strong>Твій маршрут</strong><small>починається тут</small></div>
          <div className="ins-art-spark ins-art-spark--one">✦</div>
          <div className="ins-art-spark ins-art-spark--two">✧</div>
          <img src="/images/instructors/man.png" alt=""
            style={{ maskImage: "linear-gradient(#000 70%, #0000 100%)" }} />
        </div>
      </section>

      <div className="ins-content">
        <InstructorBenefits />
        <section className="ins-catalog" id="catalog" ref={catalogRef} aria-labelledby="ins-catalog-title">
          <div className="ins-section-heading ins-catalog-heading">
            <div><p className="ins-eyebrow">Обирай свідомо</p><h2 id="ins-catalog-title">Інструктори з водіння</h2><p className="ins-result-count">{loading ? "Завантажуємо анкети…" : loadError ? "Не вдалося завантажити анкети" : `${results.length} ${results.length === 1 ? "інструктор" : results.length >= 2 && results.length <= 4 ? "інструктори" : "інструкторів"}`}</p></div>
            <button className="ins-button ins-button--outline ins-mobile-filter-toggle" type="button" onClick={() => setFilterOpen(true)}>Фільтри <span aria-hidden="true">☷</span></button>
          </div>
          <div className="ins-catalog-layout">
            <InstructorFilters instructors={instructors} filters={filters} isOpen={filterOpen} onChange={(next) => { setFilters(next); setVisibleCount(PAGE_SIZE); }} onClose={() => setFilterOpen(false)} />
            <div className="ins-results">
              <p className="ins-demo-note"><span aria-hidden="true">i</span> Демонстраційні анкети для попереднього перегляду платформи. Це не реальні оголошення.</p>
              {loading ? <div className="ins-empty-state" role="status">Завантажуємо інструкторів…</div>
                : loadError ? <div className="ins-empty-state" role="alert">Не вдалося завантажити інструкторів. Спробуй оновити сторінку.</div>
                : results.length ? <>
                  <div className="ins-grid">
                    {results.slice(0, visibleCount).map((instructor) => <InstructorCard instructor={instructor} key={instructor.slug} />)}
                  </div>
                  {visibleCount < results.length && <button className="ins-button ins-button--outline ins-load-more" type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>Показати ще інструкторів <span aria-hidden="true">↓</span></button>}
                </> : <div className="ins-empty-state"><span aria-hidden="true">⌕</span><h3>За цими умовами нікого не знайшли</h3><p>Зміни місто або послаб фільтри — можливо, знайдеться інший зручний варіант.</p><button className="ins-text-button" type="button" onClick={() => setFilters({ city: "", district: "", category: "", transmission: "", minPrice: "", maxPrice: "", sort: "recommended" })}>Очистити фільтри</button></div>}
            </div>
          </div>
        </section>
        <InstructorCTA />
        <InstructorFAQ />
        <footer className="ins-footer"><a href={instructorPath("/v3/")}>← Повернутися до Roadwise</a><span>Практика, з якої починається впевненість.</span></footer>
      </div>
    </main>
  );
}
