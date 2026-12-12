import crypto from "node:crypto";

const maxAuthAgeSeconds = 10 * 60;
const allowedClockSkewSeconds = 30;

export function verifyTelegramLogin(payload, botToken, now = Date.now()) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !botToken) return null;

  const { hash, id, first_name: firstName, auth_date: authDate } = payload;
  if (typeof hash !== "string" || !/^[a-f0-9]{64}$/i.test(hash) ||
      !Number.isSafeInteger(id) || id <= 0 ||
      !Number.isSafeInteger(authDate) || authDate <= 0 ||
      typeof firstName !== "string" || !firstName.trim() ||
      Array.from(firstName).length > 64 || /[\u0000-\u001f\u007f]/.test(firstName)) {
    return null;
  }

  const fields = Object.entries(payload).filter(([key]) => key !== "hash");
  if (fields.some(([, value]) => typeof value !== "string" && (typeof value !== "number" || !Number.isFinite(value)))) {
    return null;
  }

  const ageSeconds = Math.floor(now / 1000) - authDate;
  if (ageSeconds > maxAuthAgeSeconds || ageSeconds < -allowedClockSkewSeconds) return null;

  const dataCheckString = fields
    .sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const expectedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest();
  const receivedHash = Buffer.from(hash, "hex");
  if (!crypto.timingSafeEqual(expectedHash, receivedHash)) return null;

  const username = typeof payload.username === "string" && /^[A-Za-z0-9_]{5,32}$/.test(payload.username)
    ? payload.username
    : null;
  return { telegramId: String(id), firstName: firstName.trim(), username };
}
