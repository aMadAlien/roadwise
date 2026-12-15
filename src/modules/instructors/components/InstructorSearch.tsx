import type { FormEvent } from "react";
import Dropdown from "../../../client/elements/Dropdown";
import { mockInstructors } from "../data/mockInstructors";
import type { InstructorCategory, InstructorSearch as SearchValues, Transmission } from "../types";

const cities = [...new Set(mockInstructors.map(({ city }) => city))].sort((a, b) => a.localeCompare(b, "uk"));

export function InstructorSearch({ values, onChange, onSearch }: {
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
      <Dropdown label="Місто" placeholder="Оберіть місто" options={cities} value={values.city} onSelect={(city) => onChange({ ...values, city })} />
      <Dropdown<InstructorCategory> label="Категорія" placeholder="Будь-яка" options={["A", "B", "C", "D", "BE"]} value={values.category} onSelect={(category) => onChange({ ...values, category })} />
      <Dropdown<Transmission> label="Коробка передач" placeholder="Не важливо" options={["Механіка", "Автомат"]} value={values.transmission} onSelect={(transmission) => onChange({ ...values, transmission })} />

      <button className="ins-button ins-button--primary" type="submit">Знайти інструктора <span aria-hidden="true">→</span></button>
    </form>
  );
}
