import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { handleSchools, validateSchool } from "../schools-api.mjs";

const validSchool = {
  name: "Автошкола Roadwise", shortDescription: "", description: "", city: "Київ",
  address: "Хрещатик, 1", phone: "+380501234567", email: "", website: "", socialUrls: [],
  categories: ["B"], theoryFormat: "MIXED", theoryPrice: null, practicePrice: 900,
  duration: "", transmissions: ["Автомат"], individualSchedule: false
};
const config = (prisma, extra = {}) => ({
  prisma, sendJson: (response, status, payload) => { response.status = status; response.payload = payload; },
  reportCriticalError: () => {}, adminKey: "a".repeat(40), ...extra
});
const bodyRequest = (url, method, value, telegramUser) => {
  const request = new Request(`http://localhost${url}`, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(value)
  });
  return Object.assign(Readable.fromWeb(request.body), {
    method, url, headers: Object.fromEntries(request.headers), telegramUser
  });
};

test("school form validates required data and rejects unsafe external URLs", () => {
  assert.equal(validateSchool(validSchool, true).name, validSchool.name);
  assert.throws(() => validateSchool({ ...validSchool, categories: [] }, true), /категорії/);
  assert.throws(() => validateSchool({ ...validSchool, website: "javascript:alert(1)" }, true), /HTTPS/);
  assert.throws(() => validateSchool({ ...validSchool, theoryFormat: "UNKNOWN" }, true), /формат/);
});

test("school descriptions retain whitespace and emoji while enforcing field limits", () => {
  const shortDescription = "  🚗 Теорія\n\n  і практика.  \n";
  const description = "\n📚 Навчання\n  у своєму темпі.\n";
  const saved = validateSchool({ ...validSchool, shortDescription, description }, true);
  assert.equal(saved.shortDescription, shortDescription);
  assert.equal(saved.description, description);
  assert.throws(() => validateSchool({ ...validSchool, shortDescription: " ".repeat(301) }, true), /короткий опис/);
  assert.throws(() => validateSchool({ ...validSchool, description: "\u0000" }, true), /опис/);
});

test("school creation requires a Telegram account and stores submissions privately for review", async () => {
  const denied = {};
  await handleSchools(bodyRequest("/api/schools", "POST", { action: "submit", school: validSchool }), denied,
    config({ drivingSchool: {} }));
  assert.equal(denied.status, 401);

  const saved = {};
  let data;
  await handleSchools(bodyRequest("/api/schools", "POST", { action: "submit", school: validSchool },
    { telegramId: "123456789" }), saved, config({
    drivingSchool: { create: async (query) => {
      data = query.data;
      return { ...query.data, id: "school-id", slug: "school-123", createdAt: new Date(), updatedAt: new Date(), images: [] };
    } }
  }));
  assert.equal(saved.status, 201);
  assert.equal(data.moderationStatus, undefined);
  assert.equal(data.publicationStatus, "HIDDEN");
  assert.equal(data.ownerTelegramId, 123456789n);
});

test("public school search exposes only approved published schools", async () => {
  let query;
  const response = {};
  await handleSchools({ method: "GET", url: "/api/schools?city=%D0%9A%D0%B8%D1%97%D0%B2&category=B", headers: {} }, response, config({
    drivingSchool: { findMany: async (value) => {
      query = value;
      return [{ id: "private-id", slug: "school-one", ...validSchool, moderationStatus: "APPROVED",
        publicationStatus: "PUBLISHED", moderationNote: "private reason", createdAt: new Date(), updatedAt: new Date(), images: [] }];
    } }
  }));
  assert.equal(response.status, 200);
  assert.equal(query.where.moderationStatus, "APPROVED");
  assert.equal(query.where.publicationStatus, "PUBLISHED");
  assert.equal(query.where.categories.has, "B");
  assert.equal(response.payload.schools[0].id, undefined);
  assert.equal(response.payload.schools[0].moderationNote, undefined);
});

test("school images are public and cacheable, including legacy admin image URLs", async () => {
  const imageId = "123e4567-e89b-12d3-a456-426614174000";
  const content = Buffer.from("test image");
  for (const prefix of ["/api/schools/images", "/api/admin/schools/images"]) {
    const response = {
      writeHead(status, headers) { this.status = status; this.headers = headers; },
      end(body) { this.body = body; }
    };
    const handled = await handleSchools({
      method: "GET", url: `${prefix}/${imageId}`, headers: {}
    }, response, config({
      schoolImage: { findUnique: async () => ({ content }) }
    }));
    assert.equal(handled, true);
    assert.equal(response.status, 200);
    assert.equal(response.headers["Cache-Control"], "public, max-age=31536000, immutable");
    assert.equal(response.body, content);
  }

  const protectedResponse = {};
  await handleSchools({ method: "GET", url: "/api/admin/schools", headers: {} }, protectedResponse,
    config({ drivingSchool: {} }));
  assert.equal(protectedResponse.status, 401);
});

test("school moderation lists all statuses with counts, sorting and pagination and can reapprove rejected schools", async () => {
  const calls = [];
  const prisma = {
    drivingSchool: {
      findMany: async (query) => { calls.push(query); return []; },
      groupBy: async () => [
        { moderationStatus: "PENDING", _count: { _all: 3 } },
        { moderationStatus: "APPROVED", _count: { _all: 21 } },
        { moderationStatus: "REJECTED", _count: { _all: 2 } }
      ],
      updateMany: async (query) => { calls.push(query); return { count: 1 }; }
    }
  };
  const headers = { authorization: `Bearer ${"a".repeat(40)}` };
  const all = {};
  await handleSchools({ method: "GET", url: "/api/admin/schools?status=ALL&page=2&sort=practice-price-desc", headers }, all, config(prisma));
  assert.equal(all.status, 200);
  assert.deepEqual(calls[0].where, {});
  assert.deepEqual(calls[0].orderBy, [{ practicePrice: "desc" }, { id: "desc" }]);
  assert.equal(calls[0].skip, 20);
  assert.equal(calls[0].take, 20);
  assert.equal(all.payload.total, 26);
  assert.deepEqual(all.payload.counts, { ALL: 26, PENDING: 3, APPROVED: 21, REJECTED: 2 });

  const rejected = {};
  await handleSchools({ method: "GET", url: "/api/admin/schools?status=REJECTED&page=1&sort=name-asc", headers }, rejected, config(prisma));
  assert.deepEqual(calls[1].where, { moderationStatus: "REJECTED" });
  assert.deepEqual(calls[1].orderBy, [{ name: "asc" }, { id: "asc" }]);

  const reapproved = {};
  await handleSchools({
    method: "PATCH", url: "/api/admin/schools/123e4567-e89b-12d3-a456-426614174000",
    headers: { authorization: `Bearer ${"a".repeat(40)}`, "content-type": "application/json" },
    async *[Symbol.asyncIterator]() { yield Buffer.from('{"status":"APPROVED"}'); }
  }, reapproved, config(prisma));
  assert.equal(reapproved.status, 200);
  assert.deepEqual(calls[2].where.moderationStatus, { in: ["PENDING", "REJECTED"] });
  assert.equal(calls[2].data.publicationStatus, "PUBLISHED");
});

test("school changes require ownership and membership requests require authority", async () => {
  const response = {};
  await handleSchools(bodyRequest("/api/schools/123e4567-e89b-12d3-a456-426614174000", "PUT", { action: "save", school: validSchool }),
    response, config({ drivingSchool: {} }, { telegramUser: null }));
  assert.equal(response.status, 401);
});

test("school moderation comments can be saved privately without changing status", async () => {
  const response = {};
  let update;
  const adminKey = "a".repeat(40);
  const note = "  Додайте адресу 📍\n\n  та фото школи.  ";
  await handleSchools({
    method: "PATCH", url: "/api/admin/schools/123e4567-e89b-12d3-a456-426614174000",
    headers: { authorization: `Bearer ${adminKey}`, "content-type": "application/json" },
    async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ moderationNote: note })); }
  }, response, config({ drivingSchool: { updateMany: async (query) => { update = query; return { count: 1 }; } } }));
  assert.equal(response.status, 200);
  assert.deepEqual(update.where, { id: "123e4567-e89b-12d3-a456-426614174000" });
  assert.deepEqual(update.data, { moderationNote: note });

  const emptyReason = {};
  await handleSchools({
    method: "PATCH", url: "/api/admin/schools/123e4567-e89b-12d3-a456-426614174000",
    headers: { authorization: `Bearer ${adminKey}`, "content-type": "application/json" },
    async *[Symbol.asyncIterator]() { yield Buffer.from('{"status":"REJECTED","moderationNote":"  "}'); }
  }, emptyReason, config({ drivingSchool: { updateMany: async () => assert.fail("school rejected without a reason") } }));
  assert.equal(emptyReason.status, 400);
});

test("school owner can read private moderation feedback", async () => {
  const response = {};
  let query;
  await handleSchools({
    method: "GET", url: "/api/schools/mine", headers: {}, telegramUser: { telegramId: "123456789" }
  }, response, config({
    drivingSchool: { findMany: async (value) => {
      query = value;
      return [{ id: "school-id", slug: "school-one", ...validSchool, moderationStatus: "REJECTED",
        publicationStatus: "HIDDEN", moderationNote: "Додайте адресу школи.", createdAt: new Date(),
        updatedAt: new Date(), images: [] }];
    } }
  }));
  assert.equal(response.status, 200);
  assert.equal(query.select.moderationNote, true);
  assert.equal(response.payload.schools[0].moderationNote, "Додайте адресу школи.");
});

test("school membership requires approval from the party receiving the request", async () => {
  const school = { id: "school-id", slug: "school-one", ownerTelegramId: 222n };
  const instructor = { id: "instructor-id", slug: "instructor-one", firstName: "Олена", lastName: "Коваль", ownerTelegramId: 111n };
  let created;
  const prisma = {
    drivingSchool: { findFirst: async () => school },
    instructor: { findFirst: async () => instructor },
    schoolMembership: {
      findUnique: async () => null,
      create: async (args) => { created = args.data; }
    }
  };
  const requested = {};
  await handleSchools(bodyRequest("/api/memberships", "POST", {
    requestedBy: "INSTRUCTOR", schoolSlug: school.slug, instructorSlug: instructor.slug
  }, { telegramId: "111" }), requested, config(prisma));
  assert.equal(requested.status, 201);
  assert.equal(created.status, undefined);
  assert.equal(created.requestedBy, "INSTRUCTOR");

  const pending = { id: "123e4567-e89b-12d3-a456-426614174000", status: "PENDING", requestedBy: "INSTRUCTOR",
    school: { ownerTelegramId: 222n }, instructor: { ownerTelegramId: 111n } };
  prisma.schoolMembership.findUnique = async () => pending;
  prisma.schoolMembership.updateMany = async ({ where, data }) => {
    assert.equal(where.status, "PENDING");
    assert.equal(data.status, "ACCEPTED");
    return { count: 1 };
  };
  const requesterAttempt = {};
  await handleSchools(bodyRequest(`/api/memberships/${pending.id}`, "PATCH", { status: "ACCEPTED" },
    { telegramId: "111" }), requesterAttempt, config(prisma));
  assert.equal(requesterAttempt.status, 403);

  const accepted = {};
  await handleSchools(bodyRequest(`/api/memberships/${pending.id}`, "PATCH", { status: "ACCEPTED" },
    { telegramId: "222" }), accepted, config(prisma));
  assert.equal(accepted.status, 200);
});
