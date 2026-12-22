import crypto from "node:crypto";
import Busboy from "busboy";
import sharp from "sharp";

const categories = ["A", "B", "C", "D", "BE"];
const transmissions = ["Механіка", "Автомат"];
const maxFileSize = 3 * 1024 * 1024;
const maxRequestSize = 16 * 1024 * 1024;
const allowedFields = new Set([
  "firstName", "lastName", "phone", "email", "city", "districts", "categories",
  "experienceYears", "carMake", "carModel", "carYear", "transmission", "price",
  "durationMinutes", "description", "telegramUrl", "viberUrl", "consent", "retainedImageIds"
]);

class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function text(value, label, min, max, optional = false, multiline = false) {
  if (typeof value !== "string") {
    if (optional && value === undefined) return null;
    throw new InputError(`Вкажіть ${label}.`);
  }
  const result = value.trim();
  if (optional && !result) return null;
  const controlCharacters = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/;
  if (result.length < min || (multiline ? value.length : result.length) > max || controlCharacters.test(value)) {
    throw new InputError(`Некоректне поле: ${label}.`);
  }
  return multiline ? value : result;
}

function number(value, label, min, max) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new InputError(`Некоректне поле: ${label}.`);
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < min || result > max) throw new InputError(`Некоректне поле: ${label}.`);
  return result;
}

function contactUrl(value, label, hosts) {
  const raw = text(value, label, 1, 500, true);
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new InputError(`Некоректне посилання: ${label}.`);
  }
  if (url.protocol !== "https:" || url.username || url.password ||
      !hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    throw new InputError(`Некоректне посилання: ${label}.`);
  }
  return url.href;
}

export function validateInstructor(fields) {
  for (const key of Object.keys(fields)) {
    if (!allowedFields.has(key)) throw new InputError("Форма містить невідомі поля.");
  }
  const phone = text(fields.phone, "номер телефону", 10, 20);
  if (!/^\+?[\d\s()-]+$/.test(phone) || !/^\d{10,15}$/.test(phone.replace(/\D/g, ""))) {
    throw new InputError("Вкажіть коректний номер телефону.");
  }
  const email = text(fields.email, "email", 3, 254, true);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError("Вкажіть коректний email.");
  const districts = text(fields.districts, "райони", 1, 160).split(",").map((item) => item.trim());
  if (districts.length > 20 || districts.some((item) => !item || item.length > 80)) {
    throw new InputError("Вкажіть коректні райони через кому.");
  }
  let selectedCategories;
  try {
    selectedCategories = JSON.parse(fields.categories);
  } catch {
    throw new InputError("Оберіть категорії водіння.");
  }
  if (!Array.isArray(selectedCategories) || !selectedCategories.length ||
      selectedCategories.some((item) => !categories.includes(item)) ||
      new Set(selectedCategories).size !== selectedCategories.length) {
    throw new InputError("Оберіть коректні категорії водіння.");
  }
  if (!transmissions.includes(fields.transmission)) throw new InputError("Оберіть коробку передач.");
  if (fields.consent !== "true") throw new InputError("Необхідна згода на обробку даних.");
  const durationMinutes = number(fields.durationMinutes, "тривалість", 45, 120);
  if (![45, 60, 90, 120].includes(durationMinutes)) throw new InputError("Оберіть тривалість заняття.");
  return {
    firstName: text(fields.firstName, "ім’я", 1, 50),
    lastName: text(fields.lastName, "прізвище", 1, 50),
    phone, email,
    city: text(fields.city, "місто", 1, 80),
    districts,
    categories: selectedCategories,
    experienceYears: number(fields.experienceYears, "досвід", 0, 60),
    carMake: text(fields.carMake, "марка автомобіля", 1, 50),
    carModel: text(fields.carModel, "модель автомобіля", 1, 50),
    carYear: number(fields.carYear, "рік автомобіля", 1980, new Date().getFullYear() + 1),
    transmission: fields.transmission,
    price: number(fields.price, "вартість", 1, 100000),
    durationMinutes,
    description: text(fields.description, "опис", 30, 1000, false, true),
    telegramUrl: contactUrl(fields.telegramUrl, "Telegram", ["t.me", "telegram.me"]),
    viberUrl: contactUrl(fields.viberUrl, "Viber", ["viber.com"])
  };
}

async function readRegistration(request) {
  if (!/^multipart\/form-data\s*;/i.test(request.headers["content-type"] || "")) {
    throw new InputError("Надішліть форму з фотографіями.");
  }
  const contentLength = Number(request.headers["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > maxRequestSize) {
    throw new InputError("Форма завелика.", 413);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxRequestSize) throw new InputError("Форма завелика.", 413);
    chunks.push(chunk);
  }
  const fields = Object.create(null);
  const files = [];
  await new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({ headers: request.headers, limits: { files: 5, fileSize: maxFileSize, fields: 20, fieldSize: 4096, parts: 25 } });
    } catch {
      reject(new InputError("Некоректний формат форми."));
      return;
    }
    let error = null;
    const fail = (message) => { error ||= new InputError(message); };
    parser.on("field", (name, value, info) => {
      if (info.valueTruncated || Object.hasOwn(fields, name)) fail("Некоректні поля форми.");
      fields[name] = name === "description" ? value.replace(/\r\n/g, "\n") : value;
    });
    parser.on("file", (name, stream, info) => {
      const contents = [];
      if (!["portrait", "carPhotos"].includes(name) || !["image/jpeg", "image/png", "image/webp"].includes(info.mimeType)) {
        fail("Дозволені лише фотографії JPEG, PNG або WebP.");
      }
      stream.on("data", (chunk) => contents.push(chunk));
      stream.on("limit", () => fail("Кожна фотографія має бути не більшою за 3 МБ."));
      stream.on("end", () => files.push({ name, content: Buffer.concat(contents) }));
    });
    parser.on("filesLimit", () => fail("Можна додати не більше п’яти фотографій."));
    parser.on("fieldsLimit", () => fail("Забагато полів форми."));
    parser.on("partsLimit", () => fail("Форма містить забагато частин."));
    parser.on("error", () => reject(new InputError("Не вдалося прочитати форму.")));
    parser.on("close", () => error ? reject(error) : resolve());
    parser.end(Buffer.concat(chunks));
  });
  if (files.filter((file) => file.name === "portrait").length > 1 ||
      files.filter((file) => file.name === "carPhotos").length > 4) {
    throw new InputError("Додайте одне фото інструктора та до чотирьох фото автомобіля.");
  }
  const data = validateInstructor(fields);
  const images = [];
  for (const file of files) {
    try {
      const image = sharp(file.content, { limitInputPixels: 16_000_000, animated: false });
      const metadata = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("Unsupported image");
      const content = await image.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      images.push({ kind: file.name === "portrait" ? "portrait" : "car", content });
    } catch {
      throw new InputError("Не вдалося прочитати фотографію. Використайте JPEG, PNG або WebP.");
    }
  }
  let retainedImageIds = [];
  if (fields.retainedImageIds !== undefined) {
    try {
      retainedImageIds = JSON.parse(fields.retainedImageIds);
    } catch {
      throw new InputError("Некоректний список фотографій.");
    }
    if (!Array.isArray(retainedImageIds) || retainedImageIds.length > 5 ||
        retainedImageIds.some((id) => typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id)) ||
        new Set(retainedImageIds).size !== retainedImageIds.length) {
      throw new InputError("Некоректний список фотографій.");
    }
  }
  return { data, images, retainedImageIds };
}

const publicSelect = {
  slug: true, firstName: true, lastName: true, city: true, districts: true,
  categories: true, transmission: true, price: true, durationMinutes: true,
  experienceYears: true, carMake: true, carModel: true, carYear: true,
  createdAt: true, description: true, phone: true, telegramUrl: true, viberUrl: true, ownerTelegramId: true,
  images: { select: { id: true, kind: true, position: true }, orderBy: { position: "asc" } },
  memberships: { where: { status: "ACCEPTED", school: { moderationStatus: "APPROVED", publicationStatus: "PUBLISHED" } },
    select: { school: { select: { slug: true, name: true } } } }
};

function publicInstructor(item, admin = false, owner = false) {
  const prefix = owner ? "/api/instructors/my-images/" : admin ? "/api/admin/instructors/images/" : "/api/instructors/images/";
  const { images, memberships, id, status, email, updatedAt, ownerTelegramId, moderationNote, ...publicData } = item;
  const result = {
    ...publicData,
    schools: (memberships || []).map((membership) => membership.school),
    portraitUrl: images.find((image) => image.kind === "portrait") ? `${prefix}${images.find((image) => image.kind === "portrait").id}` : "",
    carPhotoUrls: images.filter((image) => image.kind === "car").map((image) => `${prefix}${image.id}`)
  };
  if (admin || owner) Object.assign(result, { id, status, email, updatedAt,
    moderationNote: moderationNote || null,
    ...(admin ? { ownerTelegramId: item.ownerTelegramId?.toString() || null } : {}) });
  return result;
}

export function parseInstructorQuery(params) {
  const allowed = new Set(["city", "district", "category", "transmission", "minPrice", "maxPrice", "sort", "page", "limit"]);
  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) throw new InputError("Некоректні параметри пошуку.");
  }
  const city = text(params.get("city") || "", "місто", 1, 80, true);
  const district = text(params.get("district") || "", "район", 1, 80, true);
  const category = params.get("category") || "";
  const transmission = params.get("transmission") || "";
  if (category && !categories.includes(category)) throw new InputError("Некоректна категорія.");
  if (transmission && !transmissions.includes(transmission)) throw new InputError("Некоректна коробка передач.");
  const minPrice = params.has("minPrice") ? number(params.get("minPrice"), "мінімальна ціна", 0, 100000) : null;
  const maxPrice = params.has("maxPrice") ? number(params.get("maxPrice"), "максимальна ціна", 0, 100000) : null;
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) throw new InputError("Мінімальна ціна перевищує максимальну.");
  const page = params.has("page") ? number(params.get("page"), "сторінка", 1, 10000) : 1;
  const limit = params.has("limit") ? number(params.get("limit"), "розмір сторінки", 1, 50) : 6;
  const sort = params.get("sort") || "recommended";
  const orders = { recommended: "desc", newest: "desc", "price-asc": "asc", "price-desc": "desc" };
  if (!Object.hasOwn(orders, sort)) throw new InputError("Некоректне сортування.");
  const where = {
    status: "APPROVED",
    ...(city && { city: { equals: city, mode: "insensitive" } }),
    ...(district && { districts: { has: district } }),
    ...(category && { categories: { has: category } }),
    ...(transmission && { transmission }),
    ...(minPrice !== null || maxPrice !== null ? { price: { ...(minPrice !== null && { gte: minPrice }), ...(maxPrice !== null && { lte: maxPrice }) } } : {})
  };
  return { where, city, page, limit, orderBy: [{ [sort.startsWith("price-") ? "price" : "createdAt"]: orders[sort] }, { id: "asc" }] };
}

function authorized(request, adminKey) {
  if (!adminKey 
    // || adminKey.length < 32
  ) return false;
  const token = (request.headers.authorization || "").match(/^Bearer (.+)$/)?.[1] || "";
  const digest = (value) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(digest(token), digest(adminKey));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) throw new InputError("Запит завеликий.", 413);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InputError("Некоректний JSON.");
  }
}

export async function handleInstructors(request, response, { prisma, sendJson, reportCriticalError, allowSubmission, allowAdminFailure, adminKey }) {
  const url = new URL(request.url, "http://localhost");
  const pathname = url.pathname;
  const isAdmin = pathname === "/api/admin/instructors" || pathname.startsWith("/api/admin/instructors/");
  if (!isAdmin && pathname !== "/api/instructors" && !pathname.startsWith("/api/instructors/")) return false;
  if (isAdmin && !authorized(request, adminKey)) {
    if (allowAdminFailure && !allowAdminFailure(request, response)) return true;
    sendJson(response, adminKey && adminKey.length >= 32 ? 401 : 503, { error: "Доступ до модерації недоступний." });
    return true;
  }
  if (!prisma) {
    sendJson(response, 503, { error: "Сервіс інструкторів тимчасово недоступний." });
    return true;
  }
  try {
    if (!isAdmin && pathname === "/api/instructors" && request.method === "POST") {
      if (!request.telegramUser) {
        sendJson(response, 401, { error: "Увійдіть через Telegram, щоб створити анкету." });
        return true;
      }
      if (!allowSubmission(request, response)) return true;
      const { data, images } = await readRegistration(request);
      const ownerTelegramId = BigInt(request.telegramUser.telegramId);
      if (await prisma.instructor.findUnique({ where: { ownerTelegramId }, select: { id: true } })) {
        sendJson(response, 409, { error: "У вас уже є анкета інструктора." });
        return true;
      }
      const counts = { portrait: 0, car: 0 };
      const created = await prisma.instructor.create({
        data: {
          ...data,
          ownerTelegramId,
          slug: `instructor-${crypto.randomBytes(12).toString("hex")}`,
          status: "PENDING",
          images: { create: images.map((image) => ({ ...image, position: counts[image.kind]++ })) }
        },
        select: { id: true }
      });
      sendJson(response, 201, { id: created.id, message: "Анкету надіслано на модерацію." });
      return true;
    }
    if (!isAdmin && pathname === "/api/instructors/me" && ["GET", "PUT"].includes(request.method)) {
      if (!request.telegramUser) {
        sendJson(response, 401, { error: "Увійдіть через Telegram." });
        return true;
      }
      const ownerTelegramId = BigInt(request.telegramUser.telegramId);
      const instructor = await prisma.instructor.findUnique({
        where: { ownerTelegramId },
        select: { ...publicSelect, id: true, status: true, email: true, updatedAt: true, moderationNote: true }
      });
      if (!instructor) {
        sendJson(response, 404, { error: "Анкету не знайдено." });
        return true;
      }
      if (request.method === "GET") {
        sendJson(response, 200, { instructor: publicInstructor(instructor, false, true) });
        return true;
      }
      const { data, images, retainedImageIds } = await readRegistration(request);
      const retained = instructor.images.filter((image) => retainedImageIds.includes(image.id));
      if (retained.length !== retainedImageIds.length ||
          retained.filter((image) => image.kind === "portrait").length + images.filter((image) => image.kind === "portrait").length > 1 ||
          retained.filter((image) => image.kind === "car").length + images.filter((image) => image.kind === "car").length > 4) {
        throw new InputError("Перевірте список фотографій.");
      }
      const counts = {
        portrait: Math.max(-1, ...retained.filter((image) => image.kind === "portrait").map((image) => image.position)) + 1,
        car: Math.max(-1, ...retained.filter((image) => image.kind === "car").map((image) => image.position)) + 1
      };
      const updated = await prisma.instructor.update({
        where: { ownerTelegramId },
        data: {
          ...data,
          images: {
            deleteMany: { id: { notIn: retainedImageIds } },
            create: images.map((image) => ({ ...image, position: counts[image.kind]++ }))
          }
        },
        select: { ...publicSelect, id: true, status: true, email: true, updatedAt: true, moderationNote: true }
      });
      sendJson(response, 200, { message: "Анкету оновлено.", instructor: publicInstructor(updated, false, true) });
      return true;
    }
    if (!isAdmin && pathname === "/api/instructors/me/resubmit" && request.method === "POST") {
      if (!request.telegramUser) {
        sendJson(response, 401, { error: "Увійдіть через Telegram." });
        return true;
      }
      const ownerTelegramId = BigInt(request.telegramUser.telegramId);
      const result = await prisma.instructor.updateMany({
        where: { ownerTelegramId, status: { in: ["REJECTED", "DEACTIVATED"] } },
        data: { status: "PENDING" }
      });
      if (!result.count) {
        const instructor = await prisma.instructor.findUnique({ where: { ownerTelegramId }, select: { id: true } });
        sendJson(response, instructor ? 409 : 404, {
          error: instructor ? "На повторну модерацію можна надіслати лише відхилену анкету." : "Анкету не знайдено."
        });
        return true;
      }
      sendJson(response, 200, { status: "PENDING" });
      return true;
    }
    const ownerImageMatch = pathname.match(/^\/api\/instructors\/my-images\/([a-f0-9-]+)$/i);
    if (!isAdmin && ownerImageMatch && request.method === "GET") {
      if (!request.telegramUser) {
        sendJson(response, 401, { error: "Увійдіть через Telegram." });
        return true;
      }
      const image = await prisma.instructorImage.findFirst({
        where: { id: ownerImageMatch[1], instructor: { ownerTelegramId: BigInt(request.telegramUser.telegramId) } },
        select: { content: true }
      });
      if (!image) sendJson(response, 404, { error: "Фото не знайдено." });
      else {
        response.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        response.end(image.content);
      }
      return true;
    }
    if (!isAdmin && pathname === "/api/instructors" && request.method === "GET") {
      const { where, city, page, limit, orderBy } = parseInstructorQuery(url.searchParams);
      const [items, total, cities, districtRows] = await prisma.$transaction([
        prisma.instructor.findMany({ where, select: publicSelect, orderBy, skip: (page - 1) * limit, take: limit }),
        prisma.instructor.count({ where }),
        prisma.instructor.findMany({ where: { status: "APPROVED" }, distinct: ["city"], select: { city: true } }),
        prisma.instructor.findMany({ where: { status: "APPROVED", ...(city && { city: { equals: city, mode: "insensitive" } }) }, select: { districts: true } })
      ]);
      sendJson(response, 200, {
        instructors: items.map((item) => publicInstructor(item)),
        total, page, limit,
        cities: cities.map((item) => item.city).sort((a, b) => a.localeCompare(b, "uk")),
        districts: [...new Set(districtRows.flatMap((item) => item.districts))].sort((a, b) => a.localeCompare(b, "uk"))
      });
      return true;
    }
    const imageMatch = pathname.match(isAdmin ? /^\/api\/admin\/instructors\/images\/([a-f0-9-]+)$/i : /^\/api\/instructors\/images\/([a-f0-9-]+)$/i);
    if (imageMatch && request.method === "GET") {
      const image = await prisma.instructorImage.findFirst({
        where: { id: imageMatch[1], ...(isAdmin ? {} : { instructor: { status: "APPROVED" } }) },
        select: { content: true }
      });
      if (!image) sendJson(response, 404, { error: "Фото не знайдено." });
      else {
        response.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        response.end(image.content);
      }
      return true;
    }
    if (isAdmin && pathname === "/api/admin/instructors" && request.method === "GET") {
      const status = url.searchParams.get("status") || "PENDING";
      const statuses = ["PENDING", "APPROVED", "REJECTED", "DEACTIVATED"];
      if (status !== "ALL" && !statuses.includes(status)) throw new InputError("Некоректний статус.");
      const page = url.searchParams.has("page") ? number(url.searchParams.get("page"), "сторінка", 1, 1000000) : 1;
      const sort = url.searchParams.get("sort") || "newest";
      const orders = {
        newest: [{ createdAt: "desc" }, { id: "desc" }],
        oldest: [{ createdAt: "asc" }, { id: "asc" }],
        "name-asc": [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
        "name-desc": [{ lastName: "desc" }, { firstName: "desc" }, { id: "desc" }],
        "price-asc": [{ price: "asc" }, { id: "asc" }],
        "price-desc": [{ price: "desc" }, { id: "desc" }]
      };
      if (!Object.hasOwn(orders, sort)) throw new InputError("Некоректне сортування.");
      const limit = 20;
      const [items, groups] = await Promise.all([prisma.instructor.findMany({
        where: status === "ALL" ? {} : { status },
        select: { ...publicSelect, id: true, status: true, email: true, updatedAt: true, moderationNote: true },
        orderBy: orders[sort], skip: (page - 1) * limit, take: limit
      }), prisma.instructor.groupBy({ by: ["status"], _count: { _all: true } })]);
      const counts = { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, DEACTIVATED: 0 };
      for (const group of groups) {
        counts[group.status] = group._count._all;
        counts.ALL += group._count._all;
      }
      sendJson(response, 200, { instructors: items.map((item) => publicInstructor(item, true)), page, limit, total: counts[status], counts });
      return true;
    }
    const adminMatch = pathname.match(/^\/api\/admin\/instructors\/([a-f0-9-]+)$/i);
    const claimMatch = pathname.match(/^\/api\/admin\/instructors\/([a-f0-9-]+)\/claim$/i);
    if (isAdmin && claimMatch && request.method === "PUT") {
      const payload = await readJson(request);
      if (!payload || Object.keys(payload).length !== 1 || typeof payload.telegramId !== "string" ||
          !/^[1-9]\d{0,19}$/.test(payload.telegramId)) {
        throw new InputError("Вкажіть коректний Telegram ID.");
      }
      const telegramId = BigInt(payload.telegramId);
      const users = await prisma.$queryRaw`SELECT 1 FROM users WHERE telegram_id = ${telegramId} LIMIT 1`;
      if (!users.length) throw new InputError("Обліковий запис Telegram не знайдено.", 404);
      const result = await prisma.instructor.updateMany({
        where: { id: claimMatch[1], ownerTelegramId: null },
        data: { ownerTelegramId: telegramId }
      });
      if (!result.count) sendJson(response, 409, { error: "Анкету не знайдено або власник уже призначений." });
      else sendJson(response, 200, { message: "Власника анкети призначено." });
      return true;
    }
    if (isAdmin && adminMatch && request.method === "PATCH") {
      const payload = await readJson(request);
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          Object.keys(payload).some((key) => !["status", "moderationNote"].includes(key)) ||
          !Object.keys(payload).length ||
          (payload.status !== undefined && !["APPROVED", "REJECTED", "PENDING", "DEACTIVATED"].includes(payload.status)) ||
          (payload.moderationNote !== undefined && (typeof payload.moderationNote !== "string" ||
            payload.moderationNote.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(payload.moderationNote)))) {
        throw new InputError("Некоректний статус.");
      }
      if (payload.status === "REJECTED" && !payload.moderationNote?.trim()) {
        throw new InputError("Додайте приватний коментар із причиною відхилення.");
      }
      const data = {
        ...(payload.status ? { status: payload.status } : {}),
        ...(payload.moderationNote !== undefined ? { moderationNote: payload.moderationNote.trim() ? payload.moderationNote : null } : {})
      };
      const result = await prisma.instructor.updateMany({ where: { id: adminMatch[1] }, data });
      if (!result.count) sendJson(response, 404, { error: "Анкету не знайдено." });
      else sendJson(response, 200, { status: payload.status });
      return true;
    }
    const profileMatch = pathname.match(/^\/api\/instructors\/([a-z0-9-]+)$/);
    if (!isAdmin && profileMatch && request.method === "GET") {
      const item = await prisma.instructor.findFirst({ where: { slug: profileMatch[1], status: "APPROVED" }, select: publicSelect });
      if (!item) sendJson(response, 404, { error: "Анкету не знайдено." });
      else sendJson(response, 200, { instructor: publicInstructor(item) });
      return true;
    }
    sendJson(response, 404, { error: "Ресурс не знайдено." });
  } catch (error) {
    if (error instanceof InputError) sendJson(response, error.status, { error: error.message });
    else {
      const validationDetail = error?.name === "PrismaClientValidationError"
        ? error.message.match(/Unknown argument `[^`]+`|Unknown field `[^`]+`|Argument `[^`]+` is missing|Invalid value for argument `[^`]+`/)?.[0] || ""
        : "";
      console.error("Instructor API error:", request.method, pathname, error?.name, error?.code || "", validationDetail);
      void reportCriticalError(new Error("Instructor API request failed"), "instructors-api");
      sendJson(response, 500, { error: "Не вдалося обробити запит. Спробуйте пізніше." });
    }
  }
  return true;
}
