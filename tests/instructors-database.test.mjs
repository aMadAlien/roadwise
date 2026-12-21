import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { test } from "node:test";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";
import { handleInstructors } from "../instructors-api.mjs";

const prisma = process.env.DATABASE_URL ? new PrismaClient() : null;
const adminKey = randomUUID() + randomUUID();

function responseStub() {
  return {
    headers: {},
    writeHead(status, headers) { this.status = status; this.headers = headers || {}; },
    end(body) { this.body = body; }
  };
}

async function callApi(method, url, { body, headers = {}, admin = false, telegramUser } = {}) {
  const response = responseStub();
  const request = body instanceof Request
    ? Object.assign(Readable.fromWeb(body.body), { method, url, headers: Object.fromEntries(body.headers), telegramUser })
    : { method, url, headers: { ...headers, ...(admin ? { authorization: `Bearer ${adminKey}` } : {}) }, ...(body ? { async *[Symbol.asyncIterator]() { yield Buffer.from(body); } } : {}) };
  await handleInstructors(request, response, {
    prisma, sendJson: (res, status, payload) => { res.status = status; res.payload = payload; },
    reportCriticalError: () => {}, allowSubmission: () => true, adminKey
  });
  return response;
}

test("instructor submission, moderation, publication, profile and photo work against PostgreSQL", {
  skip: !(process.env.RUN_INSTRUCTOR_DB_TESTS === "1" && prisma) && "Run via npm run test:instructors:db"
}, async () => {
  const city = `Roadwise Test ${randomUUID()}`;
  const telegramId = (BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000))).toString();
  let instructorId;
  try {
    await prisma.$executeRaw`INSERT INTO users (telegram_id, first_name) VALUES (${telegramId}, 'DB test')`;
    const form = new FormData();
    const fields = {
      firstName: "Тест", lastName: "Інструктор", phone: "+380501234567", email: "",
      city, districts: "Тестовий район", categories: JSON.stringify(["B"]),
      experienceYears: "5", carMake: "Toyota", carModel: "Test", carYear: "2021",
      transmission: "Автомат", price: "850", durationMinutes: "60",
      description: "Тестова анкета для перевірки збереження та модерації записів.",
      telegramUrl: "", viberUrl: "", consent: "true"
    };
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#35a26e" } }).png().toBuffer();
    form.append("portrait", new Blob([png], { type: "image/png" }), "portrait.png");
    const request = new Request("http://localhost/api/instructors", { method: "POST", body: form });
    const created = await callApi("POST", "/api/instructors", { body: request, telegramUser: { telegramId } });
    assert.equal(created.status, 201);
    instructorId = created.payload.id;

    const pending = await prisma.instructor.findUnique({
      where: { id: instructorId }, include: { images: true }
    });
    assert.equal(pending.status, "PENDING");
    assert.equal(pending.images.length, 1);
    assert.ok(pending.images[0].content.byteLength > 0);

    let response = await callApi("GET", `/api/instructors?city=${encodeURIComponent(city)}`);
    assert.equal(response.status, 200);
    assert.equal(response.payload.total, 0);
    response = await callApi("GET", `/api/instructors/${pending.slug}`);
    assert.equal(response.status, 404);

    response = await callApi("PATCH", `/api/admin/instructors/${instructorId}`, { body: '{"status":"APPROVED"}', admin: true });
    assert.equal(response.status, 200);

    response = await callApi("GET", `/api/instructors?city=${encodeURIComponent(city)}`);
    assert.equal(response.status, 200);
    assert.equal(response.payload.total, 1);
    assert.equal(response.payload.instructors[0].email, undefined);
    assert.equal(response.payload.instructors[0].slug, pending.slug);

    response = await callApi("GET", `/api/instructors/${pending.slug}`);
    assert.equal(response.status, 200);
    const imageId = pending.images[0].id;
    response = await callApi("GET", `/api/instructors/images/${imageId}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers["Content-Type"], "image/jpeg");
    assert.ok(response.body instanceof Uint8Array);
    assert.deepEqual([...response.body.slice(0, 2)], [0xff, 0xd8]);

    response = await callApi("PATCH", `/api/admin/instructors/${instructorId}`, { body: '{"status":"DEACTIVATED"}', admin: true });
    assert.equal(response.status, 200);
    response = await callApi("GET", `/api/instructors?city=${encodeURIComponent(city)}`);
    assert.equal(response.payload.total, 0);
    response = await callApi("GET", `/api/instructors/${pending.slug}`);
    assert.equal(response.status, 404);
    response = await callApi("GET", `/api/instructors/images/${imageId}`);
    assert.equal(response.status, 404);
    response = await callApi("GET", `/api/admin/instructors/images/${imageId}`, { admin: true });
    assert.equal(response.status, 200);
    response = await callApi("PATCH", `/api/admin/instructors/${instructorId}`, { body: '{"status":"APPROVED"}', admin: true });
    assert.equal(response.status, 200);
    response = await callApi("GET", `/api/instructors/${pending.slug}`);
    assert.equal(response.status, 200);
  } finally {
    if (instructorId) await prisma.instructor.deleteMany({ where: { id: instructorId } });
    await prisma.$executeRaw`DELETE FROM users WHERE telegram_id = ${telegramId}`;
  }
});

test.after(async () => {
  if (prisma) await prisma.$disconnect();
});
