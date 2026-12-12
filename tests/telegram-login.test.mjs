import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { once } from "node:events";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { verifyTelegramLogin } from "../telegram-login.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const botToken = "123456789:test-bot-token";
const now = Date.now();

function signedPayload(payload) {
  const dataCheckString = Object.entries(payload)
    .sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const hash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  return { ...payload, hash };
}

test("valid Telegram login payload returns only the account fields needed by Roadwise", () => {
  const payload = signedPayload({
    id: 123456789,
    first_name: "Тест",
    username: "test_user",
    auth_date: Math.floor(now / 1000),
    photo_url: "https://example.test/avatar.jpg"
  });

  assert.deepEqual(verifyTelegramLogin(payload, botToken, now), {
    telegramId: "123456789",
    firstName: "Тест",
    username: "test_user"
  });
});

test("rejects altered, expired, malformed, and future-dated login payloads", () => {
  const payload = signedPayload({
    id: 123456789,
    first_name: "Тест",
    auth_date: Math.floor(now / 1000)
  });

  assert.equal(verifyTelegramLogin({ ...payload, first_name: "Інше" }, botToken, now), null);
  assert.equal(verifyTelegramLogin(signedPayload({
    id: 123456789,
    first_name: "Тест",
    auth_date: Math.floor(now / 1000) - 601
  }), botToken, now), null);
  assert.equal(verifyTelegramLogin(signedPayload({ id: 123456789, first_name: "Тест", auth_date: Math.floor(now / 1000) + 31 }), botToken, now), null);
  assert.equal(verifyTelegramLogin({ ...payload, id: Number.MAX_SAFE_INTEGER + 1 }, botToken, now), null);
});

test("Telegram login endpoints stay disabled until a database is configured", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "roadwise-telegram-login-"));
  const listener = createServer();
  let server;
  try {
    await Promise.all(["server.mjs", "available-topics.js", "user-data.mjs", "package.json"].map((file) =>
      copyFile(path.join(root, file), path.join(directory, file))));
    listener.listen(0, "127.0.0.1");
    await once(listener, "listening");
    const port = listener.address().port;
    await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));

    server = spawn(process.execPath, ["server.mjs"], {
      cwd: directory,
      env: {
        ...process.env,
        PORT: String(port),
        DATABASE_URL: "",
        TELEGRAM_BOT_TOKEN: botToken,
        TELEGRAM_LOGIN_BOT_USERNAME: "roadwise_bot",
        TELEGRAM_WEBHOOK_URL: ""
      },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    server.stdout.on("data", (chunk) => { output += chunk; });
    server.stderr.on("data", (chunk) => { output += chunk; });
    const base = `http://127.0.0.1:${port}`;
    let session;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (server.exitCode !== null) throw new Error(`Server exited: ${output}`);
      try {
        session = await fetch(`${base}/api/auth/session`, { cache: "no-store" });
        if (session.ok) break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }

    assert.ok(session?.ok, `Server failed to start: ${output}`);
    assert.deepEqual(await session.json(), {
      enabled: false,
      authenticated: false,
      accountId: null,
      firstName: null,
      username: null
    });
    const challenge = await fetch(`${base}/api/auth/challenge`, { method: "POST" });
    assert.equal(challenge.status, 503);
    const logout = await fetch(`${base}/api/auth/logout`, { method: "POST" });
    assert.equal(logout.status, 401);
    const accountData = await fetch(`${base}/api/account/data`);
    assert.equal(accountData.status, 401);
    const accountSync = await fetch(`${base}/api/account/data/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ snapshot: { "roadwise-history": "[]" } })
    });
    assert.equal(accountSync.status, 401);
  } finally {
    if (server && server.exitCode === null) {
      server.kill();
      await once(server, "exit");
    }
    if (listener.listening) await new Promise((resolve) => listener.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
