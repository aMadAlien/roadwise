import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import sharp from "sharp";
import { handleInstructors, parseInstructorQuery, validateInstructor } from "../instructors-api.mjs";

const validFields = {
  firstName: "Олена",
  lastName: "Коваль",
  phone: "+380 50 123 45 67",
  email: "",
  city: "Київ",
  districts: "Подільський, Оболонський",
  categories: JSON.stringify(["B", "BE"]),
  experienceYears: "8",
  carMake: "Toyota",
  carModel: "Corolla",
  carYear: "2021",
  transmission: "Автомат",
  price: "850",
  durationMinutes: "60",
  description: "Спокійні практичні заняття для впевненого водіння у місті.",
  telegramUrl: "https://t.me/roadwise",
  viberUrl: "",
  consent: "true"
};

test("instructor registration validates and normalizes submitted fields", () => {
  const instructor = validateInstructor(validFields);
  assert.deepEqual(instructor.districts, ["Подільський", "Оболонський"]);
  assert.deepEqual(instructor.categories, ["B", "BE"]);
  assert.equal(instructor.phone, "+380 50 123 45 67");
  assert.equal(instructor.email, null);
});

test("instructor descriptions retain whitespace and emoji without weakening validation", () => {
  const description = "  🚗 Спокійні заняття з водіння.\n\n  Практика у місті.  \n";
  assert.equal(validateInstructor({ ...validFields, description }).description, description);
  assert.throws(() => validateInstructor({ ...validFields, description: " ".repeat(1001) }), /опис/);
  assert.throws(() => validateInstructor({ ...validFields, description: `${description}\u0000` }), /опис/);
});

test("registration rejects invalid contacts, fields and client-controlled moderation status", () => {
  assert.throws(() => validateInstructor({ ...validFields, phone: "call me" }), /номер телефону/);
  assert.throws(() => validateInstructor({ ...validFields, email: "not-an-email" }), /email/);
  assert.throws(() => validateInstructor({ ...validFields, price: "0" }), /вартість/);
  assert.throws(() => validateInstructor({ ...validFields, status: "APPROVED" }), /невідомі поля/);
  assert.throws(() => validateInstructor({ ...validFields, consent: "false" }), /згода/);
});

test("instructor search validates filters and applies public status and pagination", () => {
  const query = parseInstructorQuery(new URLSearchParams(
    "city=%D0%9A%D0%B8%D1%97%D0%B2&district=%D0%9F%D0%BE%D0%B4%D1%96%D0%BB%D1%8C%D1%81%D1%8C%D0%BA%D0%B8%D0%B9&category=B&transmission=%D0%90%D0%B2%D1%82%D0%BE%D0%BC%D0%B0%D1%82&minPrice=700&maxPrice=1000&sort=price-asc&page=2&limit=10"
  ));
  assert.equal(query.where.status, "APPROVED");
  assert.deepEqual(query.where.districts, { has: "Подільський" });
  assert.deepEqual(query.where.categories, { has: "B" });
  assert.deepEqual(query.where.price, { gte: 700, lte: 1000 });
  assert.equal(query.page, 2);
  assert.equal(query.limit, 10);
  assert.equal(query.orderBy[0].price, "asc");
  assert.throws(() => parseInstructorQuery(new URLSearchParams("sort=phone")), /сортування/);
  assert.throws(() => parseInstructorQuery(new URLSearchParams("page=0")), /сторінка/);
});

test("public catalog only queries approved instructors and omits private email", async () => {
  const response = {
    headers: {},
    writeHead(status, headers) { this.status = status; this.headers = headers || {}; },
    end(body) { this.body = body; }
  };
  const calls = [];
  const prisma = {
    $transaction: async (operations) => Promise.all(operations),
    instructor: {
      findMany: async (query) => {
        calls.push(query);
        if (query.distinct) return [{ city: "Київ" }];
        if (query.skip !== undefined) return [{
          slug: "olena-koval", firstName: "Олена", lastName: "Коваль", email: "private@example.com",
          ownerTelegramId: 123456789n, moderationNote: "private reason", images: [], districts: ["Подільський"], categories: ["B"]
        }];
        if (query.select?.districts) return [{ districts: ["Подільський"] }];
        return [{
          slug: "olena-koval", firstName: "Олена", lastName: "Коваль", email: "private@example.com",
          ownerTelegramId: 123456789n, images: [], districts: ["Подільський"], categories: ["B"]
        }];
      },
      count: async (query) => { calls.push(query); return 1; }
    }
  };
  const handled = await handleInstructors(
    { method: "GET", url: "/api/instructors", headers: {} },
    response,
    { prisma, sendJson: (res, status, payload) => { res.status = status; res.payload = payload; }, reportCriticalError: () => {}, allowSubmission: () => true, adminKey: "" }
  );
  assert.equal(handled, true);
  assert.equal(response.status, 200);
  assert.equal(calls[0].where.status, "APPROVED");
  assert.equal(calls[1].where.status, "APPROVED");
  assert.equal(response.payload.instructors[0].email, undefined);
  assert.equal(response.payload.instructors[0].ownerTelegramId, undefined);
  assert.equal(response.payload.instructors[0].moderationNote, undefined);
  assert.doesNotThrow(() => JSON.stringify(response.payload));
  assert.equal(response.payload.total, 1);
});

test("pending profiles are hidden by the public profile query", async () => {
  const response = { writeHead() {}, end() {} };
  let where;
  await handleInstructors(
    { method: "GET", url: "/api/instructors/not-approved", headers: {} },
    response,
    {
      prisma: { instructor: { findFirst: async (query) => { where = query.where; return null; } } },
      sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
      reportCriticalError: () => {}, allowSubmission: () => true, adminKey: ""
    }
  );
  assert.deepEqual(where, { slug: "not-approved", status: "APPROVED" });
  assert.equal(response.status, 404);
});

test("submission stores validated fields and assigns pending status itself", async () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(validFields)) form.append(key, value);
  const description = "  🚗 Практичні заняття з водіння.\n\n  Безпечний рух у місті.  \n";
  form.set("description", description);
  const request = new Request("http://localhost/api/instructors", { method: "POST", body: form });
  let created;
  const response = {};
  const handled = await handleInstructors(
    Object.assign(Readable.fromWeb(request.body), {
      method: "POST",
      url: "/api/instructors",
      headers: Object.fromEntries(request.headers),
      telegramUser: { telegramId: "123456789" }
    }),
    response,
    {
      prisma: { instructor: {
        findUnique: async () => null,
        create: async (args) => { created = args.data; return { id: "test-id" }; }
      } },
      sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
      reportCriticalError: () => {}, allowSubmission: () => true, adminKey: ""
    }
  );
  assert.equal(handled, true);
  assert.equal(response.status, 201);
  assert.equal(created.status, "PENDING");
  assert.match(created.slug, /^instructor-[a-f0-9]{24}$/);
  assert.equal(created.firstName, "Олена");
  assert.deepEqual(created.districts, ["Подільський", "Оболонський"]);
  assert.equal(created.description, description);
});

test("submission decodes and stores uploaded photos as optimized JPEGs", async () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(validFields)) form.append(key, value);
  const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#35a26e" } }).png().toBuffer();
  form.append("portrait", new Blob([png], { type: "image/png" }), "portrait.png");
  const request = new Request("http://localhost/api/instructors", { method: "POST", body: form });
  let created;
  const response = {};
  await handleInstructors(
    Object.assign(Readable.fromWeb(request.body), {
      method: "POST", url: "/api/instructors", headers: Object.fromEntries(request.headers),
      telegramUser: { telegramId: "123456789" }
    }),
    response,
    {
      prisma: { instructor: {
        findUnique: async () => null,
        create: async (args) => { created = args.data; return { id: "test-id" }; }
      } },
      sendJson: (res, status) => { res.status = status; },
      reportCriticalError: () => {}, allowSubmission: () => true, adminKey: ""
    }
  );
  assert.equal(response.status, 201);
  assert.equal(created.images.create[0].kind, "portrait");
  assert.ok(Buffer.isBuffer(created.images.create[0].content));
  assert.deepEqual(await sharp(created.images.create[0].content).metadata().then(({ format }) => format), "jpeg");
});

test("instructor submission requires Telegram ownership and prevents multiple profiles", async () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(validFields)) form.append(key, value);
  const createRequest = () => new Request("http://localhost/api/instructors", { method: "POST", body: form });
  const response = {};
  const config = {
    prisma: { instructor: { findUnique: async () => null, create: async () => ({ id: "created" }) } },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, allowSubmission: () => true, adminKey: ""
  };
  const request = await createRequest();
  await handleInstructors(Object.assign(Readable.fromWeb(request.body), {
    method: "POST", url: "/api/instructors", headers: Object.fromEntries(request.headers)
  }), response, config);
  assert.equal(response.status, 401);

  const duplicateResponse = {};
  const duplicate = await createRequest();
  const duplicateConfig = {
    ...config,
    prisma: { instructor: { findUnique: async () => ({ id: "existing" }), create: async () => assert.fail("duplicate profile created") } }
  };
  await handleInstructors(Object.assign(Readable.fromWeb(duplicate.body), {
    method: "POST", url: "/api/instructors", headers: Object.fromEntries(duplicate.headers),
    telegramUser: { telegramId: "123456789" }
  }), duplicateResponse, duplicateConfig);
  assert.equal(duplicateResponse.status, 409);
});

test("admin can attach an existing unowned instructor to a Telegram account exactly once", async () => {
  const response = {};
  let where;
  const adminKey = "a".repeat(40);
  await handleInstructors({
    method: "PUT", url: "/api/admin/instructors/123e4567-e89b-12d3-a456-426614174000/claim",
    headers: { authorization: `Bearer ${adminKey}` },
    async *[Symbol.asyncIterator]() { yield Buffer.from('{"telegramId":"123456789"}'); }
  }, response, {
    prisma: {
      $queryRaw: async () => [{ "?column?": 1 }],
      instructor: { updateMany: async (query) => { where = query; return { count: 1 }; } }
    },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, adminKey
  });
  assert.equal(response.status, 200);
  assert.equal(where.where.ownerTelegramId, null);
  assert.equal(where.data.ownerTelegramId, 123456789n);
});

test("moderation endpoints require the admin key and only accept status changes", async () => {
  const response = {};
  const sendJson = (res, status, payload) => { res.status = status; res.payload = payload; };
  const config = {
    prisma: { instructor: { updateMany: async ({ where, data }) => ({ count: where.id === "123e4567-e89b-12d3-a456-426614174000" && data.status === "APPROVED" ? 1 : 0 }) } },
    sendJson, reportCriticalError: () => {}, allowSubmission: () => true, adminKey: "a".repeat(40)
  };
  await handleInstructors(
    { method: "PATCH", url: "/api/admin/instructors/123e4567-e89b-12d3-a456-426614174000", headers: {}, async *[Symbol.asyncIterator]() { yield Buffer.from('{"status":"APPROVED"}'); } },
    response, config
  );
  assert.equal(response.status, 401);

  const authorizedResponse = {};
  await handleInstructors(
    { method: "PATCH", url: "/api/admin/instructors/123e4567-e89b-12d3-a456-426614174000", headers: { authorization: `Bearer ${config.adminKey}` }, async *[Symbol.asyncIterator]() { yield Buffer.from('{"status":"APPROVED"}'); } },
    authorizedResponse, config
  );
  assert.equal(authorizedResponse.status, 200);
  assert.deepEqual(authorizedResponse.payload, { status: "APPROVED" });
});

test("instructor moderator notes are private and can be saved with a rejection", async () => {
  const response = {};
  let update;
  const adminKey = "a".repeat(40);
  const config = {
    prisma: { instructor: { updateMany: async (query) => { update = query; return { count: 1 }; } } },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, adminKey
  };
  const missingNote = {};
  await handleInstructors({
    method: "PATCH", url: "/api/admin/instructors/123e4567-e89b-12d3-a456-426614174000",
    headers: { authorization: `Bearer ${adminKey}` },
    async *[Symbol.asyncIterator]() { yield Buffer.from('{"status":"REJECTED"}'); }
  }, missingNote, config);
  assert.equal(missingNote.status, 400);
  assert.equal(update, undefined);

  await handleInstructors({
    method: "PATCH", url: "/api/admin/instructors/123e4567-e89b-12d3-a456-426614174000",
    headers: { authorization: `Bearer ${adminKey}` },
    async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ status: "REJECTED", moderationNote: "  Додайте фото 🚗\n\n  автомобіля.  " })); }
  }, response, config);
  assert.equal(response.status, 200);
  assert.deepEqual(update.data, { status: "REJECTED", moderationNote: "  Додайте фото 🚗\n\n  автомобіля.  " });
});

test("instructor owner can read moderator note while public results cannot", async () => {
  const response = {};
  let query;
  const adminKey = "a".repeat(40);
  await handleInstructors({
    method: "GET", url: "/api/instructors/me", headers: {}, telegramUser: { telegramId: "123456789" }
  }, response, {
    prisma: { instructor: { findUnique: async (value) => {
      query = value;
      return { id: "instructor-id", slug: "instructor-one", status: "REJECTED", email: null, updatedAt: new Date(),
        moderationNote: "Додайте фото автомобіля.", ownerTelegramId: 123456789n, images: [], memberships: [] };
    } } },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, allowSubmission: () => true, adminKey
  });
  assert.equal(response.status, 200);
  assert.equal(query.select.moderationNote, true);
  assert.equal(response.payload.instructor.moderationNote, "Додайте фото автомобіля.");
});

test("saving a rejected instructor preserves status until its owner resubmits", async () => {
  const ownerTelegramId = 123456789n;
  const instructor = {
    id: "instructor-id", slug: "instructor-one", status: "REJECTED", email: null,
    updatedAt: new Date(), moderationNote: "Додайте фото.", ownerTelegramId, images: [], memberships: []
  };
  const config = {
    prisma: { instructor: {
      findUnique: async ({ where }) => where.ownerTelegramId === ownerTelegramId ? instructor : null,
      update: async ({ where, data }) => {
        assert.equal(where.ownerTelegramId, ownerTelegramId);
        assert.equal(Object.hasOwn(data, "status"), false);
        instructor.firstName = data.firstName;
        return instructor;
      },
      updateMany: async ({ where, data }) => {
        if (where.ownerTelegramId !== ownerTelegramId || where.status !== instructor.status) return { count: 0 };
        Object.assign(instructor, data);
        return { count: 1 };
      }
    } },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, allowSubmission: () => true, adminKey: ""
  };
  const form = new FormData();
  for (const [key, value] of Object.entries(validFields)) form.append(key, value);
  form.append("retainedImageIds", "[]");
  const request = new Request("http://localhost/api/instructors/me", { method: "PUT", body: form });
  const saved = {};
  await handleInstructors(Object.assign(Readable.fromWeb(request.body), {
    method: "PUT", url: "/api/instructors/me", headers: Object.fromEntries(request.headers),
    telegramUser: { telegramId: String(ownerTelegramId) }
  }), saved, config);
  assert.equal(saved.status, 200);
  assert.equal(saved.payload.instructor.status, "REJECTED");
  assert.equal(saved.payload.instructor.firstName, validFields.firstName);
  assert.equal(saved.payload.instructor.moderationNote, "Додайте фото.");

  const endpoint = { method: "POST", url: "/api/instructors/me/resubmit", headers: {} };
  const unauthorized = {};
  await handleInstructors(endpoint, unauthorized, config);
  assert.equal(unauthorized.status, 401);
  const otherOwner = {};
  await handleInstructors({ ...endpoint, telegramUser: { telegramId: "999" } }, otherOwner, config);
  assert.equal(otherOwner.status, 404);
  assert.equal(instructor.status, "REJECTED");

  const ownerRequest = { ...endpoint, telegramUser: { telegramId: String(ownerTelegramId) } };
  const sent = {};
  await handleInstructors(ownerRequest, sent, config);
  assert.equal(sent.status, 200);
  assert.equal(instructor.status, "PENDING");
  assert.equal(instructor.moderationNote, "Додайте фото.");
  for (const status of ["PENDING", "APPROVED", "DEACTIVATED"]) {
    instructor.status = status;
    const conflict = {};
    await handleInstructors(ownerRequest, conflict, config);
    assert.equal(conflict.status, 409);
    assert.equal(instructor.status, status);
  }
});

test("admin can paginate deactivated instructors and deactivate an approved instructor", async () => {
  const calls = [];
  const config = {
    prisma: { instructor: {
      findMany: async (query) => { calls.push(query); return []; },
      groupBy: async (query) => { calls.push(query); return [{ status: "DEACTIVATED", _count: { _all: 41 } }]; },
      updateMany: async (query) => { calls.push(query); return { count: 1 }; }
    } },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, allowSubmission: () => true, adminKey: "a".repeat(40)
  };
  const headers = { authorization: `Bearer ${config.adminKey}` };
  const list = {};
  await handleInstructors({ method: "GET", url: "/api/admin/instructors?status=DEACTIVATED&page=2", headers }, list, config);
  assert.equal(list.status, 200);
  assert.deepEqual(calls[0].where, { status: "DEACTIVATED" });
  assert.equal(calls[0].skip, 20);
  assert.equal(list.payload.total, 41);
  assert.deepEqual(list.payload.counts, { ALL: 41, PENDING: 0, APPROVED: 0, REJECTED: 0, DEACTIVATED: 41 });
  const changed = {};
  await handleInstructors({
    method: "PATCH", url: "/api/admin/instructors/123e4567-e89b-12d3-a456-426614174000", headers,
    async *[Symbol.asyncIterator]() { yield Buffer.from('{"status":"DEACTIVATED"}'); }
  }, changed, config);
  assert.equal(changed.status, 200);
  assert.equal(calls[2].data.status, "DEACTIVATED");
});

test("admin all tab paginates and sorts all statuses with independent counts", async () => {
  const calls = [];
  const config = {
    prisma: { instructor: {
      findMany: async (query) => { calls.push(query); return []; },
      groupBy: async () => [
        { status: "PENDING", _count: { _all: 2 } },
        { status: "APPROVED", _count: { _all: 23 } }
      ]
    } },
    sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, adminKey: "a".repeat(40)
  };
  const headers = { authorization: `Bearer ${config.adminKey}` };
  const orders = {
    newest: [{ createdAt: "desc" }, { id: "desc" }],
    oldest: [{ createdAt: "asc" }, { id: "asc" }],
    "name-asc": [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
    "name-desc": [{ lastName: "desc" }, { firstName: "desc" }, { id: "desc" }]
  };
  for (const [sort, orderBy] of Object.entries(orders)) {
    const response = {};
    await handleInstructors({ method: "GET", url: `/api/admin/instructors?status=ALL&page=2&sort=${sort}`, headers }, response, config);
    assert.equal(response.status, 200);
    assert.deepEqual(calls.at(-1).where, {});
    assert.equal(calls.at(-1).skip, 20);
    assert.equal(calls.at(-1).take, 20);
    assert.deepEqual(calls.at(-1).orderBy, orderBy);
    assert.equal(response.payload.total, 25);
    assert.deepEqual(response.payload.counts, { ALL: 25, PENDING: 2, APPROVED: 23, REJECTED: 0, DEACTIVATED: 0 });
  }
  const invalid = {};
  await handleInstructors({ method: "GET", url: "/api/admin/instructors?status=ALL&sort=invalid", headers }, invalid, config);
  assert.equal(invalid.status, 400);
});

test("admin photographs require authentication", async () => {
  const response = {};
  await handleInstructors(
    { method: "GET", url: "/api/admin/instructors/images/123e4567-e89b-12d3-a456-426614174000", headers: {} },
    response,
    { prisma: {}, sendJson: (res, status) => { res.status = status; }, adminKey: "a".repeat(40) }
  );
  assert.equal(response.status, 401);
});
