import assert from "node:assert/strict";
import { test } from "node:test";
import { tsImport } from "tsx/esm/api";

const { filterInstructors, instructorSearchFromParams, getInstructors } = await tsImport("../src/modules/instructors/services/instructorService.ts", {
  parentURL: import.meta.url
});

test("instructor filters combine city, district, category, transmission, and price bounds", async () => {
  const instructors = await getInstructors();
  const results = filterInstructors(instructors, {
    city: "Київ",
    district: "Подільський",
    category: "B",
    transmission: "Автомат",
    minPrice: 800,
    maxPrice: 900,
    sort: "recommended"
  });
  assert.deepEqual(results.map(({ slug }) => slug), ["olena-koval"]);
});

test("instructor sorting uses prices and profile dates, not car model year", async () => {
  const instructors = await getInstructors();
  const cheapest = filterInstructors(instructors, {
    city: "", district: "", category: "", transmission: "", minPrice: "", maxPrice: "", sort: "price-asc"
  });
  assert.equal(cheapest[0].slug, "natalia-romaniuk");
  const newest = filterInstructors(instructors, {
    city: "", district: "", category: "", transmission: "", minPrice: "", maxPrice: "", sort: "newest"
  });
  assert.equal(newest[0].slug, "dmytro-savchuk");
});

test("hero search parameters accept only supported cities and filters", () => {
  assert.deepEqual(instructorSearchFromParams(new URLSearchParams("city=Львів&category=B&transmission=Автомат")), {
    city: "Львів", category: "B", transmission: "Автомат"
  });
  assert.deepEqual(instructorSearchFromParams(new URLSearchParams("city=Unknown&category=Z&transmission=Other")), {
    city: "", category: "", transmission: ""
  });
});
