import type { FormEvent } from "react";
import type { InstructorCategory, InstructorFilters as Filters, Transmission } from "../types";
import { InstructorDropdown } from "./InstructorDropdown";

interface Props {
  cities: string[];
  districts: string[];
  filters: Filters;
  isOpen: boolean;
  onChange: (filters: Filters) => void;
  onClose: () => void;
}

const categories: InstructorCategory[] = ["A", "B", "C", "D", "BE"];
const transmissions: Transmission[] = ["Механіка", "Автомат"];
const sorts = [
  { value: "recommended", label: "Спочатку рекомендовані" },
  { value: "price-asc", label: "Спочатку дешевші" },
  { value: "price-desc", label: "Спочатку дорожчі" },
  { value: "newest", label: "Нові профілі" }
] as const;

export function InstructorFilters({ cities, districts, filters, isOpen, onChange, onClose }: Props) {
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
        <InstructorDropdown label="Місто" placeholder="Усі міста" options={cities.map((city) => ({ value: city, label: city }))} value={filters.city} onChange={(value) => update("city", value)} />
        <InstructorDropdown label="Район" placeholder="Усі райони" options={districts.map((district) => ({ value: district, label: district }))} value={filters.district} onChange={(value) => update("district", value)} disabled={!districts.length} />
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
            {transmissions.map((transmission) => (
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
        <InstructorDropdown label="Сортування" placeholder="Оберіть порядок" options={sorts} value={filters.sort} onChange={(value) => update("sort", value)} allowEmpty={false} />
        <div className="ins-filter-actions">
          <button className="ins-text-button" type="button" onClick={clear}>Очистити</button>
          <button className="ins-button ins-button--primary ins-filter-apply" type="submit">Знайти</button>
        </div>
      </form>
    </>
  );
}
