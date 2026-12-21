export type InstructorCategory = "A" | "B" | "C" | "D" | "BE";
export type Transmission = "Механіка" | "Автомат";

export interface Instructor {
  slug: string;
  firstName: string;
  lastName: string;
  city: string;
  districts: string[];
  categories: InstructorCategory[];
  transmission: Transmission;
  price: number;
  durationMinutes: number;
  experienceYears: number;
  carMake: string;
  carModel: string;
  carYear: number;
  createdAt: string;
  portraitUrl: string;
  carPhotoUrls: string[];
  description: string;
  phone: string;
  email?: string;
  telegramUrl?: string;
  viberUrl?: string;
  schools?: { slug: string; name: string }[];
}

export type InstructorSort = "recommended" | "price-asc" | "price-desc" | "newest";

export interface InstructorFilters {
  city: string;
  district: string;
  category: InstructorCategory | "";
  transmission: Transmission | "";
  minPrice: number | "";
  maxPrice: number | "";
  sort: InstructorSort;
}

export type InstructorSearch = Pick<InstructorFilters, "city" | "category" | "transmission">;
