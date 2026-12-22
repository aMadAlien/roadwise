import { useEffect, useRef, useState } from "react";
import { InstructorCard } from "../components/InstructorCard";
import { InstructorCTA } from "../components/InstructorCTA";
import { InstructorFAQ } from "../components/InstructorFAQ";
import { InstructorBenefits } from "../components/InstructorBenefits";
import { InstructorFilters } from "../components/InstructorFilters";
import { InstructorSearch } from "../components/InstructorSearch";
import { instructorPath, setInstructorMetadata } from "../routes";
import { getInstructors, instructorSearchFromParams } from "../services/instructorService";
import type { Instructor, InstructorFilters as Filters, InstructorSearch as SearchValues } from "../types";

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
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [cities, setCities] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [filters, setFilters] = useState<Filters>(() => filtersFromSearch(initialSearch));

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
    setPage(1);
    catalogRef.current?.scrollIntoView();
  }

  useEffect(() => {
    const restoreSearch = () => {
      const restored = instructorSearchFromParams(new URLSearchParams(window.location.search));
      setSearch(restored);
      setFilters(filtersFromSearch(restored));
      setPage(1);
    };
    window.addEventListener("popstate", restoreSearch);
    return () => window.removeEventListener("popstate", restoreSearch);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    void getInstructors(filters, page, controller.signal).then((result) => {
      setInstructors((current) => page === 1 ? result.instructors : [...current, ...result.instructors]);
      setTotal(result.total);
      setCities(result.cities);
      setDistricts(result.districts);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.error("Не вдалося завантажити інструкторів", error);
      setLoadError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [filters, page]);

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

  useEffect(() => {
    if (!filterOpen || !window.matchMedia("(max-width: 760px)").matches) return;

    const body = document.body;
    const scrollY = window.scrollY;
    const previousStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow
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

  return (
    <main className="ins-main">
      <section className="ins-hero">
        <div className="ins-hero-content">
          <a className="ins-back-link" href={instructorPath("/")}>← Roadwise</a>
          <p className="ins-eyebrow"><span className="ins-eyebrow-dot" /> Підготовка починається з довіри</p>
          <h1>Знайди свого <span>інструктора</span> з водіння</h1>
          <p className="ins-hero-lead">Обирай інструктора за містом, автомобілем та умовами навчання. Порівнюй пропозиції та знаходь того, з ким комфортно опановувати водіння.</p>
          <InstructorSearch cities={cities} values={search} onChange={setSearch} onSearch={applySearch} />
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
          <img className="max-w-[450px] w-full" src="/images/instructors/man.png" alt=""
            style={{ maskImage: "linear-gradient(#000 70%, #0000 100%)" }} />
        </div>
      </section>

      <div className="ins-content">
        <InstructorBenefits />
        <section className="ins-catalog" id="catalog" ref={catalogRef} aria-labelledby="ins-catalog-title">
          <div className="ins-section-heading ins-catalog-heading">
            <div><p className="ins-eyebrow">Обирай свідомо</p><h2 id="ins-catalog-title">Інструктори з водіння</h2><p className="ins-result-count">{loading ? "Завантажуємо анкети…" : loadError ? "Не вдалося завантажити анкети" : `${total} ${total === 1 ? "інструктор" : total >= 2 && total <= 4 ? "інструктори" : "інструкторів"}`}</p></div>
            <button className="ins-button ins-button--outline ins-mobile-filter-toggle" type="button" onClick={() => setFilterOpen(true)}>Фільтри <span aria-hidden="true">☷</span></button>
          </div>
          <div className="ins-catalog-layout">
            <InstructorFilters cities={cities} districts={districts} filters={filters} isOpen={filterOpen} onChange={(next) => { setFilters(next); setPage(1); }} onClose={() => setFilterOpen(false)} />
            <div className="ins-results">
              {loading ? <div className="ins-empty-state" role="status">Завантажуємо інструкторів…</div>
                : loadError ? <div className="ins-empty-state" role="alert">Не вдалося завантажити інструкторів. Спробуй оновити сторінку.</div>
                : instructors.length ? <>
                  <div className="ins-grid">
                    {instructors.map((instructor) => <InstructorCard instructor={instructor} key={instructor.slug} />)}
                  </div>
                  {instructors.length < total && <button className="ins-button ins-button--outline ins-load-more" type="button" onClick={() => setPage((current) => current + 1)}>Показати ще інструкторів <span aria-hidden="true">↓</span></button>}
                </> : <div className="ins-empty-state"><span aria-hidden="true">⌕</span><h3>За цими умовами нікого не знайшли</h3><p>Зміни місто або послаб фільтри — можливо, знайдеться інший зручний варіант.</p><button className="ins-text-button" type="button" onClick={() => { setFilters({ city: "", district: "", category: "", transmission: "", minPrice: "", maxPrice: "", sort: "recommended" }); setPage(1); }}>Очистити фільтри</button></div>}
            </div>
          </div>
        </section>
        <InstructorCTA />
        <InstructorFAQ />
        <footer className="ins-footer"><a href={instructorPath("/")}>← Повернутися до Roadwise</a><span>Практика, з якої починається впевненість.</span></footer>
      </div>
    </main>
  );
}
