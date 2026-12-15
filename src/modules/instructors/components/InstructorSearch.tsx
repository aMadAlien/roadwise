import { useState, type FormEvent } from "react";
import { mockInstructors } from "../data/mockInstructors";
import { instructorPath } from "../routes";
import type { InstructorCategory, InstructorSearch as SearchValues, Transmission } from "../types";

const initialSearch: SearchValues = { city: "", category: "", transmission: "" };
const cities = [...new Set(mockInstructors.map(({ city }) => city))].sort((a, b) => a.localeCompare(b, "uk"));

export function InstructorSearch({ initialValues = initialSearch }: { initialValues?: SearchValues }) {
  const [values, setValues] = useState<SearchValues>(initialValues);
  const set = (key: keyof SearchValues, value: string) => setValues((current) => ({ ...current, [key]: value }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (values.city) params.set("city", values.city);
    if (values.category) params.set("category", values.category);
    if (values.transmission) params.set("transmission", values.transmission);
    window.location.assign(`${instructorPath("/instructors")}${params.size ? `?${params.toString()}` : ""}#catalog`);
  }

  return (
    <form className="ins-search" onSubmit={submit} aria-label="Пошук інструктора">
      <label className="ins-field">
        <span>Місто</span>
        <select value={values.city} onChange={(event) => set("city", event.target.value)}>
          <option value="">Оберіть місто</option>
          {cities.map((city) => <option value={city} key={city}>{city}</option>)}
        </select>
      </label>
      <label className="ins-field">
        <span>Категорія</span>
        <select value={values.category} onChange={(event) => set("category", event.target.value)}>
          <option value="">Будь-яка</option>
          {(["A", "B", "C", "D", "BE"] as InstructorCategory[]).map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <label className="ins-field">
        <span>Коробка передач</span>
        <select value={values.transmission} onChange={(event) => set("transmission", event.target.value)}>
          <option value="">Не важливо</option>
          {(["Механіка", "Автомат"] as Transmission[]).map((transmission) => <option value={transmission} key={transmission}>{transmission}</option>)}
        </select>
      </label>
      <button className="ins-button ins-button--primary" type="submit">Знайти інструктора <span aria-hidden="true">→</span></button>
    </form>
  );
}
