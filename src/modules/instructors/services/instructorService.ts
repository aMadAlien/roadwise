import { mockInstructors } from "../data/mockInstructors";
import type { Instructor, InstructorCategory, InstructorFilters, InstructorSearch, Transmission } from "../types";

const categories: InstructorCategory[] = ["A", "B", "C", "D", "BE"];
const transmissions: Transmission[] = ["Механіка", "Автомат"];

export async function getInstructors(): Promise<Instructor[]> {
  return mockInstructors;
}

export function getInstructorBySlug(slug: string): Instructor | undefined {
  return mockInstructors.find((instructor) => instructor.slug === slug);
}

export function filterInstructors(instructors: Instructor[], filters: InstructorFilters): Instructor[] {
  const filtered = instructors.filter((instructor) =>
    (!filters.city || instructor.city === filters.city) &&
    (!filters.district || instructor.districts.includes(filters.district)) &&
    (!filters.category || instructor.categories.includes(filters.category)) &&
    (!filters.transmission || instructor.transmission === filters.transmission) &&
    (filters.minPrice === "" || instructor.price >= filters.minPrice) &&
    (filters.maxPrice === "" || instructor.price <= filters.maxPrice)
  );

  switch (filters.sort) {
    case "price-asc":
      return filtered.sort((first, second) => first.price - second.price);
    case "price-desc":
      return filtered.sort((first, second) => second.price - first.price);
    case "newest":
      return filtered.sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));
    default:
      return filtered;
  }
}

export function instructorSearchFromParams(params: URLSearchParams): InstructorSearch {
  const city = params.get("city") || "";
  const category = params.get("category") || "";
  const transmission = params.get("transmission") || "";
  return {
    city: mockInstructors.some((instructor) => instructor.city === city) ? city : "",
    category: categories.find((item) => item === category) || "",
    transmission: transmissions.find((item) => item === transmission) || ""
  };
}
