import crypto from "node:crypto";
import sharp from "sharp";

const categories = ["A", "B", "C", "D", "BE"];
const formats = ["ONLINE", "OFFLINE", "MIXED"];
const transmissions = ["Механіка", "Автомат"];
const maxImageSize = 3 * 1024 * 1024;
const publicSchool = {
  id: true, slug: true, name: true, shortDescription: true, description: true,
  city: true, address: true, phone: true, email: true, website: true, socialUrls: true,
  categories: true, theoryFormat: true, theoryPrice: true, practicePrice: true,
  duration: true, transmissions: true, individualSchedule: true, createdAt: true, updatedAt: true,
  images: { select: { id: true, kind: true, position: true }, orderBy: { position: "asc" } }
};

class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function boundedText(value, field, max, required = false) {
  if (value === undefined || value === null || value === "") {
    if (required) throw new InputError(`Вкажіть ${field}.`);
    return "";
  }
  if (typeof value !== "string" || value.trim().length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new InputError(`Некоректне поле: ${field}.`);
  }
  const result = value.trim();
  if (required && !result) throw new InputError(`Вкажіть ${field}.`);
  return result;
}

function urls(value) {
  if (!Array.isArray(value) || value.length > 5) throw new InputError("Некоректні посилання.");
  return value.map((item) => {
    const raw = boundedText(item, "посилання", 500, true);
    let url;
    try { url = new URL(raw); } catch { throw new InputError("Некоректне посилання."); }
    if (url.protocol !== "https:" || url.username || url.password) throw new InputError("Використовуйте посилання HTTPS.");
    return url.href;
  });
}

function enumArray(value, allowed, field, required = false) {
  if (!Array.isArray(value) || value.some((item) => !allowed.includes(item)) ||
      new Set(value).size !== value.length || (required && !value.length)) {
    throw new InputError(`Оберіть ${field}.`);
  }
  return value;
}

function price(value) {
  if (value === null || value === "") return null;
  if (!Number.isSafeInteger(value) || value < 0 || value > 10000000) throw new InputError("Некоректна вартість.");
  return value;
}

export function validateSchool(value, submit) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InputError("Некоректні дані анкети.");
  const allowed = new Set(["name", "shortDescription", "description", "city", "address", "phone", "email",
    "website", "socialUrls", "categories", "theoryFormat", "theoryPrice", "practicePrice", "duration",
    "transmissions", "individualSchedule"]);
  if (Object.keys(value).some((key) => !allowed.has(key))) throw new InputError("Анкета містить невідомі поля.");
  const phone = boundedText(value.phone, "телефон", 20, submit);
  if (phone && (!/^\+?[\d\s()-]+$/.test(phone) || !/^\d{10,15}$/.test(phone.replace(/\D/g, "")))) {
    throw new InputError("Вкажіть коректний номер телефону.");
  }
  const email = boundedText(value.email, "email", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError("Вкажіть коректний email.");
  const website = boundedText(value.website, "сайт", 500);
  const theoryFormat = boundedText(value.theoryFormat, "формат навчання", 20, submit);
  if (theoryFormat && !formats.includes(theoryFormat)) throw new InputError("Оберіть формат навчання.");
  if (typeof value.individualSchedule !== "boolean") throw new InputError("Некоректний графік.");
  return {
    name: boundedText(value.name, "назву", 120, submit),
    shortDescription: boundedText(value.shortDescription, "короткий опис", 300) || null,
    description: boundedText(value.description, "опис", 4000) || null,
    city: boundedText(value.city, "місто", 80, submit),
    address: boundedText(value.address, "адресу", 250, submit), phone, email: email || null,
    website: website ? urls([website])[0] : null,
    socialUrls: urls(value.socialUrls),
    categories: enumArray(value.categories, categories, "категорії", submit),
    theoryFormat,
    theoryPrice: price(value.theoryPrice), practicePrice: price(value.practicePrice),
    duration: boundedText(value.duration, "тривалість", 100) || null,
    transmissions: enumArray(value.transmissions, transmissions, "коробку передач"),
    individualSchedule: value.individualSchedule
  };
}

async function readBody(request, limit) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > limit) throw new InputError("Запит завеликий.", 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function json(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] || "")) {
    throw new InputError("Очікується JSON.");
  }
  const body = await readBody(request, 32 * 1024);
  try { return JSON.parse(body.toString("utf8")); } catch { throw new InputError("Некоректний JSON."); }
}

function schoolResult(school, owner = false, admin = false) {
  const { images, moderationNote, ...data } = school;
  const prefix = admin ? "/api/admin/schools/images/" : "/api/schools/images/";
  return {
    ...data,
    logoUrl: images.find((image) => image.kind === "logo") ? `${prefix}${images.find((image) => image.kind === "logo").id}` : "",
    photoUrls: images.filter((image) => image.kind === "gallery").map((image) => `${prefix}${image.id}`),
    ...(owner || admin ? { moderationNote: moderationNote || null } : {}),
    ...(owner || admin ? {} : { id: undefined })
  };
}

function isAdmin(request, adminKey) {
  const token = (request.headers.authorization || "").match(/^Bearer (.+)$/)?.[1] || "";
  if (!adminKey) return false;
  const hash = (value) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(hash(token), hash(adminKey));
}

function ownerId(request) {
  if (!request.telegramUser) throw new InputError("Увійдіть через Telegram.", 401);
  return BigInt(request.telegramUser.telegramId);
}

async function ownedSchool(prisma, id, ownerTelegramId) {
  const school = await prisma.drivingSchool.findFirst({ where: { id, ownerTelegramId } });
  if (!school) throw new InputError("Анкету не знайдено.", 404);
  return school;
}

export async function handleSchools(request, response, { prisma, sendJson, reportCriticalError, adminKey, allowAdminFailure }) {
  const url = new URL(request.url, "http://localhost");
  const pathname = url.pathname;
  const admin = pathname === "/api/admin/schools" || pathname.startsWith("/api/admin/schools/");
  if (!admin && pathname !== "/api/schools" && !pathname.startsWith("/api/schools/") &&
      pathname !== "/api/memberships" && !pathname.startsWith("/api/memberships/")) return false;
  if (admin && !isAdmin(request, adminKey)) {
    if (allowAdminFailure && !allowAdminFailure(request, response)) return true;
    sendJson(response, 401, { error: "Доступ до модерації недоступний." });
    return true;
  }
  if (!prisma) {
    sendJson(response, 503, { error: "Сервіс автошкіл тимчасово недоступний." });
    return true;
  }
  try {
    if (pathname === "/api/schools" && request.method === "GET") {
      const city = boundedText(url.searchParams.get("city") || "", "місто", 80);
      const category = boundedText(url.searchParams.get("category") || "", "категорію", 5);
      if (category && !categories.includes(category)) throw new InputError("Некоректна категорія.");
      const where = {
        moderationStatus: "APPROVED", publicationStatus: "PUBLISHED",
        ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
        ...(category ? { categories: { has: category } } : {})
      };
      const schools = await prisma.drivingSchool.findMany({ where, select: publicSchool, orderBy: { createdAt: "desc" }, take: 100 });
      sendJson(response, 200, { schools: schools.map((school) => schoolResult(school)) });
      return true;
    }
    if (pathname === "/api/schools/mine" && request.method === "GET") {
      const schools = await prisma.drivingSchool.findMany({
        where: { ownerTelegramId: ownerId(request) },
        select: { ...publicSchool, moderationStatus: true, publicationStatus: true, moderationNote: true }
      });
      sendJson(response, 200, { schools: schools.map((school) => schoolResult(school, true)) });
      return true;
    }
    if (pathname === "/api/schools" && request.method === "POST") {
      const ownerTelegramId = ownerId(request);
      const body = await json(request);
      if (!body || !["draft", "submit"].includes(body.action)) throw new InputError("Оберіть дію.");
      const data = validateSchool(body.school, body.action === "submit");
      const school = await prisma.drivingSchool.create({
        data: { ...data, ownerTelegramId, slug: `school-${crypto.randomBytes(12).toString("hex")}`,
          publicationStatus: body.action === "submit" ? "HIDDEN" : "DRAFT" },
        select: { ...publicSchool, moderationStatus: true, publicationStatus: true, moderationNote: true }
      });
      sendJson(response, 201, { school: schoolResult(school, true) });
      return true;
    }
    const edit = pathname.match(/^\/api\/schools\/([a-f0-9-]{36})$/i);
    if (edit && request.method === "PUT") {
      const ownerTelegramId = ownerId(request);
      const previous = await ownedSchool(prisma, edit[1], ownerTelegramId);
      const body = await json(request);
      if (!body || !["draft", "save", "submit", "hide", "publish"].includes(body.action)) throw new InputError("Оберіть дію.");
      if (body.action === "publish" && previous.moderationStatus !== "APPROVED") throw new InputError("Анкету ще не схвалено.");
      const data = validateSchool(body.school, previous.publicationStatus === "PUBLISHED" || !["draft", "save"].includes(body.action));
      const publicationStatus = body.action === "hide" ? "HIDDEN"
        : body.action === "draft" ? "DRAFT"
          : body.action === "save" ? previous.publicationStatus
          : previous.moderationStatus === "APPROVED" ? "PUBLISHED" : "HIDDEN";
      const school = await prisma.drivingSchool.update({
        where: { id: previous.id }, data: { ...data, publicationStatus,
          ...(body.action === "submit" && previous.moderationStatus === "REJECTED" ? { moderationStatus: "PENDING" } : {}) },
        select: { ...publicSchool, moderationStatus: true, publicationStatus: true, moderationNote: true }
      });
      sendJson(response, 200, { school: schoolResult(school, true) });
      return true;
    }
    const upload = pathname.match(/^\/api\/schools\/([a-f0-9-]{36})\/images$/i);
    if (upload && request.method === "POST") {
      const school = await ownedSchool(prisma, upload[1], ownerId(request));
      const kind = url.searchParams.get("kind");
      if (!["logo", "gallery"].includes(kind)) throw new InputError("Оберіть тип фотографії.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(request.headers["content-type"])) throw new InputError("Дозволені JPEG, PNG та WebP.");
      const raw = await readBody(request, maxImageSize);
      let content;
      try {
        const image = sharp(raw, { limitInputPixels: 16_000_000, animated: false });
        const metadata = await image.metadata();
        if (!["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("Unsupported image");
        content = await image.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      } catch {
        throw new InputError("Не вдалося прочитати фотографію.");
      }
      const existing = await prisma.schoolImage.findMany({ where: { schoolId: school.id, kind }, select: { position: true } });
      if (existing.length >= (kind === "logo" ? 1 : 4)) throw new InputError("Досягнуто ліміту фотографій.");
      const image = await prisma.schoolImage.create({ data: {
        schoolId: school.id, kind, position: Math.max(-1, ...existing.map((item) => item.position)) + 1, content
      }, select: { id: true } });
      sendJson(response, 201, { url: `/api/schools/images/${image.id}` });
      return true;
    }
    const imageMatch = pathname.match(/^\/api\/(admin\/)?schools\/images\/([a-f0-9-]{36})$/i);
    if (imageMatch && request.method === "GET") {
      const image = await prisma.schoolImage.findUnique({
        where: { id: imageMatch[2] },
        select: { content: true, school: { select: { ownerTelegramId: true, moderationStatus: true, publicationStatus: true } } }
      });
      const visible = image && (admin || (image.school.moderationStatus === "APPROVED" && image.school.publicationStatus === "PUBLISHED") ||
        (request.telegramUser && image.school.ownerTelegramId === BigInt(request.telegramUser.telegramId)));
      if (!visible) throw new InputError("Фото не знайдено.", 404);
      response.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      response.end(image.content);
      return true;
    }
    if (imageMatch && !admin && request.method === "DELETE") {
      const image = await prisma.schoolImage.deleteMany({ where: { id: imageMatch[2], school: { ownerTelegramId: ownerId(request) } } });
      if (!image.count) throw new InputError("Фото не знайдено.", 404);
      sendJson(response, 200, { message: "Фото видалено." });
      return true;
    }
    if (admin && pathname === "/api/admin/schools" && request.method === "GET") {
      const status = url.searchParams.get("status") || "PENDING";
      const statuses = ["PENDING", "APPROVED", "REJECTED"];
      if (status !== "ALL" && !statuses.includes(status)) throw new InputError("Некоректний статус.");
      const page = url.searchParams.has("page") ? Number(url.searchParams.get("page")) : 1;
      if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) throw new InputError("Некоректна сторінка.");
      const sort = url.searchParams.get("sort") || "newest";
      const orders = {
        newest: [{ createdAt: "desc" }, { id: "desc" }],
        oldest: [{ createdAt: "asc" }, { id: "asc" }],
        "name-asc": [{ name: "asc" }, { id: "asc" }],
        "name-desc": [{ name: "desc" }, { id: "desc" }],
        "theory-price-asc": [{ theoryPrice: "asc" }, { id: "asc" }],
        "theory-price-desc": [{ theoryPrice: "desc" }, { id: "desc" }],
        "practice-price-asc": [{ practicePrice: "asc" }, { id: "asc" }],
        "practice-price-desc": [{ practicePrice: "desc" }, { id: "desc" }]
      };
      if (!Object.hasOwn(orders, sort)) throw new InputError("Некоректне сортування.");
      const limit = 20;
      const where = {
        publicationStatus: { not: "DRAFT" },
        ...(status === "ALL" ? {} : { moderationStatus: status })
      };
      const [schools, groups] = await Promise.all([
        prisma.drivingSchool.findMany({
          where, select: { ...publicSchool, moderationStatus: true, publicationStatus: true, moderationNote: true },
          orderBy: orders[sort], skip: (page - 1) * limit, take: limit
        }),
        prisma.drivingSchool.groupBy({
          by: ["moderationStatus"], where: { publicationStatus: { not: "DRAFT" } }, _count: { _all: true }
        })
      ]);
      const counts = { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };
      for (const group of groups) {
        counts[group.moderationStatus] = group._count._all;
        counts.ALL += group._count._all;
      }
      sendJson(response, 200, {
        schools: schools.map((school) => schoolResult(school, false, true)),
        page, limit, total: counts[status], counts
      });
      return true;
    }
    const moderate = pathname.match(/^\/api\/admin\/schools\/([a-f0-9-]{36})$/i);
    if (admin && moderate && request.method === "PATCH") {
      const body = await json(request);
      if (!body || typeof body !== "object" || Array.isArray(body) ||
          Object.keys(body).some((key) => !["status", "moderationNote"].includes(key)) ||
          !Object.keys(body).length ||
          (body.status !== undefined && !["APPROVED", "REJECTED"].includes(body.status)) ||
          (body.moderationNote !== undefined && (typeof body.moderationNote !== "string" ||
            body.moderationNote.trim().length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body.moderationNote)))) {
        throw new InputError("Некоректний коментар або статус.");
      }
      if (body.status === "REJECTED" && !body.moderationNote?.trim()) {
        throw new InputError("Додайте приватний коментар із причиною відхилення.");
      }
      const data = {
        ...(body.status ? {
          moderationStatus: body.status,
          publicationStatus: body.status === "APPROVED" ? "PUBLISHED" : "HIDDEN"
        } : {}),
        ...(body.moderationNote !== undefined ? { moderationNote: body.moderationNote.trim() || null } : {})
      };
      const result = await prisma.drivingSchool.updateMany({
        where: { id: moderate[1], ...(body.status ? { moderationStatus: { in: ["PENDING", "REJECTED"] } } : {}) },
        data
      });
      if (!result.count) throw new InputError("Анкету не знайдено або вже перевірено.", 404);
      sendJson(response, 200, { status: body.status });
      return true;
    }
    if (pathname === "/api/memberships" && request.method === "GET") {
      const ownerTelegramId = ownerId(request);
      const memberships = await prisma.schoolMembership.findMany({
        where: { OR: [{ school: { ownerTelegramId } }, { instructor: { ownerTelegramId } }] },
        select: {
          id: true, status: true, requestedBy: true,
          school: { select: { id: true, slug: true, name: true, ownerTelegramId: true } },
          instructor: { select: { id: true, slug: true, firstName: true, lastName: true, ownerTelegramId: true } }
        }, orderBy: { createdAt: "desc" }
      });
      sendJson(response, 200, { memberships: memberships.map(({ school, instructor, ...membership }) => ({
        ...membership, school: { id: school.id, slug: school.slug, name: school.name },
        instructor: { id: instructor.id, slug: instructor.slug, firstName: instructor.firstName, lastName: instructor.lastName },
        canRespond: membership.status === "PENDING" && (membership.requestedBy === "SCHOOL"
          ? instructor.ownerTelegramId === ownerTelegramId : school.ownerTelegramId === ownerTelegramId)
      })) });
      return true;
    }
    if (pathname === "/api/memberships" && request.method === "POST") {
      const ownerTelegramId = ownerId(request);
      const body = await json(request);
      if (!body || !["SCHOOL", "INSTRUCTOR"].includes(body.requestedBy) ||
          typeof body.schoolSlug !== "string" || typeof body.instructorSlug !== "string") {
        throw new InputError("Некоректна заявка.");
      }
      const [school, instructor] = await Promise.all([
        prisma.drivingSchool.findFirst({ where: { slug: body.schoolSlug, moderationStatus: "APPROVED", publicationStatus: "PUBLISHED" } }),
        prisma.instructor.findFirst({ where: { slug: body.instructorSlug, status: "APPROVED" } })
      ]);
      if (!school || !instructor || !instructor.ownerTelegramId) throw new InputError("Анкету не знайдено або вона ще не має власника.", 404);
      if (body.requestedBy === "SCHOOL" ? school.ownerTelegramId !== ownerTelegramId : instructor.ownerTelegramId !== ownerTelegramId) {
        throw new InputError("Недостатньо прав.", 403);
      }
      const key = { instructorId_schoolId: { instructorId: instructor.id, schoolId: school.id } };
      const existing = await prisma.schoolMembership.findUnique({ where: key });
      if (existing && existing.status !== "REJECTED") throw new InputError("Зв’язок або заявка вже існує.", 409);
      if (existing) {
        const result = await prisma.schoolMembership.updateMany({
          where: { id: existing.id, status: "REJECTED" },
          data: { status: "PENDING", requestedBy: body.requestedBy }
        });
        if (!result.count) throw new InputError("Заявку вже змінено.", 409);
      } else {
        await prisma.schoolMembership.create({
          data: { instructorId: instructor.id, schoolId: school.id, requestedBy: body.requestedBy }
        });
      }
      sendJson(response, 201, { message: "Заявку надіслано." });
      return true;
    }
    const membershipMatch = pathname.match(/^\/api\/memberships\/([a-f0-9-]{36})$/i);
    if (membershipMatch && ["PATCH", "DELETE"].includes(request.method)) {
      const ownerTelegramId = ownerId(request);
      const membership = await prisma.schoolMembership.findUnique({
        where: { id: membershipMatch[1] },
        select: { id: true, status: true, requestedBy: true,
          school: { select: { ownerTelegramId: true } }, instructor: { select: { ownerTelegramId: true } } }
      });
      if (!membership || (membership.school.ownerTelegramId !== ownerTelegramId && membership.instructor.ownerTelegramId !== ownerTelegramId)) {
        throw new InputError("Заявку не знайдено.", 404);
      }
      if (request.method === "DELETE") {
        await prisma.schoolMembership.delete({ where: { id: membership.id } });
        sendJson(response, 200, { message: "Зв’язок видалено." });
        return true;
      }
      const body = await json(request);
      if (!body || !["ACCEPTED", "REJECTED"].includes(body.status)) throw new InputError("Некоректна дія.");
      const canRespond = membership.requestedBy === "SCHOOL"
        ? membership.instructor.ownerTelegramId === ownerTelegramId
        : membership.school.ownerTelegramId === ownerTelegramId;
      if (!canRespond) throw new InputError("Заявку має підтвердити інша сторона.", 403);
      const result = await prisma.schoolMembership.updateMany({
        where: { id: membership.id, status: "PENDING", requestedBy: membership.requestedBy }, data: { status: body.status }
      });
      if (!result.count) throw new InputError("Заявку вже змінено.", 409);
      sendJson(response, 200, { status: body.status });
      return true;
    }
    const profile = pathname.match(/^\/api\/schools\/([a-z0-9-]+)$/);
    if (profile && request.method === "GET") {
      const school = await prisma.drivingSchool.findFirst({
        where: { slug: profile[1], moderationStatus: "APPROVED", publicationStatus: "PUBLISHED" },
        select: { ...publicSchool, memberships: { where: { status: "ACCEPTED", instructor: { status: "APPROVED" } },
          select: { instructor: { select: { slug: true, firstName: true, lastName: true, city: true } } } } }
      });
      if (!school) throw new InputError("Автошколу не знайдено.", 404);
      const { memberships, ...result } = school;
      sendJson(response, 200, { school: { ...schoolResult(result), instructors: memberships.map((item) => item.instructor) } });
      return true;
    }
    sendJson(response, 404, { error: "Ресурс не знайдено." });
  } catch (error) {
    if (error instanceof InputError) sendJson(response, error.status, { error: error.message });
    else {
      console.error("School API error:", error?.name, error?.code || "");
      void reportCriticalError(new Error("School API request failed"), "schools-api");
      sendJson(response, 500, { error: "Не вдалося обробити запит. Спробуйте пізніше." });
    }
  }
  return true;
}
