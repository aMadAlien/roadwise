import type { FormEvent } from "react";
import type { Instructor, InstructorCategory, InstructorFilters as Filters, InstructorSort, Transmission } from "../types";

interface Props {
  instructors: Instructor[];
  filters: Filters;
  isOpen: boolean;
  onChange: (filters: Filters) => void;
  onClose: () => void;
}

const categories: InstructorCategory[] = ["A", "B", "C", "D", "BE"];

export function InstructorFilters({ instructors, filters, isOpen, onChange, onClose }: Props) {
  const cities = [...new Set(instructors.map((instructor) => instructor.city))].sort((a, b) => a.localeCompare(b, "uk"));
  const districts = [...new Set(instructors.filter((instructor) => !filters.city || instructor.city === filters.city)
    .flatMap((instructor) => instructor.districts))].sort((a, b) => a.localeCompare(b, "uk"));
  const update = (key: keyof Filters, value: string | number) => {
    onChange({ ...filters, [key]: value, ...(key === "city" ? { district: "" } : {}) } as Filters);
  };
  const clear = () => onChange({ city: "", district: "", category: "", transmission: "", minPrice: "", maxPrice: "", sort: "recommended" });
  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onClose();
  };

  return (
    <>
      {isOpen && <button className="ins-filter-scrim" type="button" aria-label="Закрити фільтри" onClick={onClose} />}
      <form className={`ins-filters${isOpen ? " is-open" : ""}`} onSubmit={apply} aria-label="Фільтри інструкторів">
        <div className="ins-filters-heading">
          <div><p className="ins-eyebrow">Пошук</p><h3>Фільтри</h3></div>
          <button className="ins-icon-button ins-filter-close" type="button" aria-label="Закрити фільтри" onClick={onClose}>×</button>
        </div>
        <label className="ins-field">Місто
          <select value={filters.city} onChange={(event) => update("city", event.target.value)}>
            <option value="">Усі міста</option>
            {cities.map((city) => <option value={city} key={city}>{city}</option>)}
          </select>
        </label>
        <label className="ins-field">Район
          <select value={filters.district} onChange={(event) => update("district", event.target.value)} disabled={!districts.length}>
            <option value="">Усі райони</option>
            {districts.map((district) => <option value={district} key={district}>{district}</option>)}
          </select>
        </label>
        <fieldset className="ins-filter-group">
          <legend>Категорія водіння</legend>
          <div className="ins-choice-list">
            {categories.map((category) => (
              <label className="ins-check" key={category}>
                <input type="radio" name="instructor-filter-category" checked={filters.category === category} onChange={() => update("category", category)} />
                <span>{category}</span>
              </label>
            ))}
            <label className="ins-check"><input type="radio" name="instructor-filter-category" checked={!filters.category} onChange={() => update("category", "")} /><span>Усі</span></label>
          </div>
        </fieldset>
        <fieldset className="ins-filter-group">
          <legend>Коробка передач</legend>
          <div className="ins-choice-list">
            {(["Механіка", "Автомат"] as Transmission[]).map((transmission) => (
              <label className="ins-check" key={transmission}>
                <input type="radio" name="instructor-filter-transmission" checked={filters.transmission === transmission} onChange={() => update("transmission", transmission)} />
                <span>{transmission}</span>
              </label>
            ))}
            <label className="ins-check"><input type="radio" name="instructor-filter-transmission" checked={!filters.transmission} onChange={() => update("transmission", "")} /><span>Усі</span></label>
          </div>
        </fieldset>
        <fieldset className="ins-filter-group">
          <legend>Вартість заняття, грн</legend>
          <div className="ins-price-inputs">
            <label className="ins-field"><span className="ins-sr-only">Мінімальна ціна</span><input type="number" min="0" placeholder="Від" value={filters.minPrice} onChange={(event) => update("minPrice", event.target.value === "" ? "" : Number(event.target.value))} /></label>
            <label className="ins-field"><span className="ins-sr-only">Максимальна ціна</span><input type="number" min="0" placeholder="До" value={filters.maxPrice} onChange={(event) => update("maxPrice", event.target.value === "" ? "" : Number(event.target.value))} /></label>
          </div>
        </fieldset>
        <label className="ins-field">Сортування
          <select value={filters.sort} onChange={(event) => update("sort", event.target.value)}>
            <option value="recommended">Спочатку рекомендовані</option>
            <option value="price-asc">Спочатку дешевші</option>
            <option value="price-desc">Спочатку дорожчі</option>
            <option value="newest">Нові профілі</option>
          </select>
        </label>
        <div className="ins-filter-actions">
          <button className="ins-text-button" type="button" onClick={clear}>Очистити</button>
          <button className="ins-button ins-button--primary ins-filter-apply" type="submit">Показати результати</button>
        </div>
      </form>
    </>
  );
}
