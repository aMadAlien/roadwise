import type { FormEvent } from "react";
import { InstructorDropdown } from "./InstructorDropdown";
import type { InstructorCategory, InstructorSearch as SearchValues, Transmission } from "../types";

const categories: InstructorCategory[] = ["A", "B", "C", "D", "BE"];
const transmissions: Transmission[] = ["Механіка", "Автомат"];

export function InstructorSearch({ cities, values, onChange, onSearch }: {
  cities: string[];
  values: SearchValues;
  onChange: (values: SearchValues) => void;
  onSearch: (values: SearchValues) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(values);
  }

  return (
    <form className="ins-search" onSubmit={submit} aria-label="Пошук інструктора">
      <InstructorDropdown label="Місто" placeholder="Оберіть місто" options={cities.map((city) => ({ value: city, label: city }))} value={values.city} onChange={(city) => onChange({ ...values, city })} />
      <InstructorDropdown label="Категорія" placeholder="Будь-яка" options={categories.map((category) => ({ value: category, label: category }))} value={values.category} onChange={(category) => onChange({ ...values, category })} />
      <InstructorDropdown label="Коробка передач" placeholder="Не важливо" options={transmissions.map((transmission) => ({ value: transmission, label: transmission }))} value={values.transmission} onChange={(transmission) => onChange({ ...values, transmission })} />

      <button className="ins-button ins-button--primary" type="submit">Знайти інструктора <span aria-hidden="true">→</span></button>
    </form>
  );
}
