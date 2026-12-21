import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { AVAILABLE_TOPICS } from "../available-topics.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let server;
let baseUrl;
let serverOutput = "";

async function unusedPort() {
  const listener = createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

before(async () => {
  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      TELEGRAM_BOT_TOKEN: "",
      TELEGRAM_WEBHOOK_URL: "",
      TELEGRAM_WEBHOOK_SECRET: ""
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  server.stdout.on("data", (chunk) => { serverOutput += chunk; });
  server.stderr.on("data", (chunk) => { serverOutput += chunk; });

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`SEO test server exited early:\n${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/pdr-test/`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`SEO test server did not start:\n${serverOutput}`);
});

after(() => {
  if (server && server.exitCode === null) server.kill();
});

test("home page links to searchable SEO sections and states the service terms", async () => {
  const response = await fetch(baseUrl);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Безкоштовні тести ПДР України онлайн/);
  assert.match(html, /без реєстрації та(?: без)? реклами/i);
  assert.match(html, /property="og:image" content="https:\/\/roadwise\.in\.ua\/images\/roadwise-social\.png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /name="twitter:image"/);
  assert.match(html, /href="\/temy\/"/);
  assert.match(html, /href="\/bilety\/"/);
  assert.match(html, /href="\/kategorii\/"/);
});

test("SEO asset URLs use content versions and SEO pages are not cached", async () => {
  const seoResponse = await fetch(`${baseUrl}/pdr-test/`);
  const seoHtml = await seoResponse.text();
  const stylesheetVersion = seoHtml.match(/href="\/seo\.css\?v=([a-f0-9]{12})"/)?.[1];
  const stylesheet = await readFile(path.join(root, "seo.css"));
  assert.equal(stylesheetVersion, createHash("sha256").update(stylesheet).digest("hex").slice(0, 12));
  assert.match(seoResponse.headers.get("cache-control"), /no-store/);
});

test("the root and instructor routes serve the React app", async () => {
  let homeHtml;
  for (const pathname of ["/", "/index.html"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await fetch(`${baseUrl}${pathname}?source=test`, { method, redirect: "manual" });
      assert.equal(response.status, 200, `${method} ${pathname}`);
      if (method === "GET") {
        homeHtml = await response.text();
        assert.match(homeHtml, /id="root"/);
      }
    }
  }
  const homeScript = homeHtml.match(/src="(\/assets\/[^"?]+\.js)"/)?.[1];
  assert.ok(homeScript);
  assert.equal((await fetch(`${baseUrl}${homeScript}`)).status, 200);
  assert.equal((await fetch(`${baseUrl}/favicon.svg`)).status, 200);
  const instructors = await fetch(`${baseUrl}/instructors?source=test`);
  const instructorsHtml = await instructors.text();
  assert.equal(instructors.status, 200);
  assert.match(instructorsHtml, /id="root"/);
  assert.match(instructorsHtml, /Завантажуємо сторінку/);
  assert.match(instructorsHtml, /src="\/assets\/[^"?]+\.js"/);
  const admin = await fetch(`${baseUrl}/instructors/admin`);
  assert.equal(admin.status, 200);
  assert.match(await admin.text(), /instructor-page-loader/);
  for (const pathname of ["/instructors/profile", "/instructors/schools", "/instructors/schools/mine",
    "/instructors/schools/new", "/instructors/schools/admin", "/instructors/memberships"]) {
    const response = await fetch(`${baseUrl}${pathname}`);
    assert.equal(response.status, 200, pathname);
    assert.match(await response.text(), /id="root"/, pathname);
  }
});

test("only public static files are served", async () => {
  for (const pathname of [
    "/analytics.html", "/analytics.css", "/analytics.js", "/seo.css",
    "/robots.txt", "/images/design/test_bg_2.jpg", "/questions.by-topic/index.json"
  ]) {
    assert.equal((await fetch(`${baseUrl}${pathname}`)).status, 200, pathname);
  }
  for (const pathname of [
    "/server.mjs", "/package.json", "/analytics.json", "/.env",
    "/images/%2e%2e%2fserver.mjs", "/assets/%2e%2e%2findex.html",
    "/test/assets/%2e%2e%2findex.html", "/questions.by-topic/%2e%2e%2fserver.mjs"
  ]) {
    assert.equal((await fetch(`${baseUrl}${pathname}`)).status, 404, pathname);
  }
});

test("the instructor HTML entry redirects to the catalog", async () => {
  for (const method of ["GET", "HEAD"]) {
    const response = await fetch(`${baseUrl}/instructors.html?city=Kyiv`, { method, redirect: "manual" });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), "/instructors?city=Kyiv");
  }
});

test("the test build is served separately under /test/", async () => {
  execFileSync(process.execPath, [
    path.join(root, "node_modules", "vite", "bin", "vite.js"),
    "build", "--base", "/test/", "--outDir", "dist-test"
  ], { cwd: root });

  for (const [pathname, destination] of [
    ["/test?source=test", "/test/?source=test"],
    ["/test/instructors.html?source=test", "/test/instructors?source=test"]
  ]) {
    const response = await fetch(`${baseUrl}${pathname}`, { redirect: "manual" });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), destination);
  }
  for (const pathname of ["/test/", "/test/instructors", "/test/instructors/register", "/test/instructors/admin", "/test/instructor/olena-koval"]) {
    const response = await fetch(`${baseUrl}${pathname}`);
    const html = await response.text();
    assert.equal(response.status, 200, pathname);
    assert.match(html, /id="root"/, pathname);
    const script = html.match(/src="(\/test\/assets\/[^"?]+\.js)"/)?.[1];
    assert.ok(script, pathname);
    assert.equal((await fetch(`${baseUrl}${script}`)).status, 200, script);
    if (pathname !== "/test/") assert.match(html, /instructor-page-loader/, pathname);
  }
  const production = await fetch(baseUrl);
  assert.match(await production.text(), /src="\/assets\/[^"?]+\.js"/);
});

test("old entry points redirect to the React app and preserve query parameters", async () => {
  for (const pathname of ["/index-v1.html", "/v2", "/v2/", "/v3", "/v3/", "/v3.html"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await fetch(`${baseUrl}${pathname}?source=test`, { method, redirect: "manual" });
      assert.equal(response.status, 301, `${method} ${pathname}`);
      assert.equal(response.headers.get("location"), "/?source=test");
    }
  }
});

test("the legacy page redirect preserves query parameters and fragments", async () => {
  const script = await readFile(path.join(root, "version-routing.js"), "utf8");
  let destination;
  const window = {
    location: { pathname: "/index-v1.html", search: "?source=test", hash: "#section", replace: (url) => { destination = url; } }
  };
  runInNewContext(script, { window });
  assert.equal(destination, "/?source=test#section");
});

test("topic, ticket, license category, and special-topic routes render unique indexed pages", async () => {
  const pages = [
    ["/bilety/", /Тести ПДР за білетами онлайн/],
    ["/kategorii/b/", /Тести ПДР категорії B, B1 онлайн/],
    ["/znaky-zaboronni/", /Заборонні дорожні знаки/],
    ["/huzhovyi-transport/", /гужовий віз/],
    ["/temy/07-vymohy-do-osib-yaki-keruyut-huzhovym-transportom-i-pohonychiv-tvaryn/", /8 питань/]
  ];

  for (const [pathname, expectedContent] of pages) {
    const response = await fetch(`${baseUrl}${pathname}`);
    const html = await response.text();
    assert.equal(response.status, 200, pathname);
    assert.match(html, /<h1>/, pathname);
    assert.match(html, /rel="canonical"/, pathname);
    assert.match(html, /property="og:image"/, pathname);
    assert.match(html, /name="twitter:image"/, pathname);
    assert.match(html, expectedContent, pathname);
  }

  const redirect = await fetch(`${baseUrl}/bilety`, { redirect: "manual" });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get("location"), "/bilety/");

  const missing = await fetch(`${baseUrl}/temy/not-a-real-topic/`);
  assert.equal(missing.status, 404);
});

test("sitemap lists every available topic and all SEO landing pages", async () => {
  const response = await fetch(`${baseUrl}/sitemap.xml`);
  const xml = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/xml/);
  for (const topic of AVAILABLE_TOPICS) {
    assert.ok(xml.includes(`https://roadwise.in.ua/temy/${topic}/`), `Missing topic in sitemap: ${topic}`);
  }
  for (const pathname of ["/pdr-test/", "/bilety/", "/kategorii/a/", "/znaky/", "/huzhovyi-transport/"]) {
    assert.ok(xml.includes(`https://roadwise.in.ua${pathname}`), `Missing SEO route in sitemap: ${pathname}`);
  }
});

test("social preview image is publicly served as a 1200 by 630 PNG", async () => {
  const response = await fetch(`${baseUrl}/images/roadwise-social.png`);
  const image = Buffer.from(await response.arrayBuffer());
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /image\/png/);
  assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
});

test("questions by ids returns only requested questions", async () => {
  const ids = ["PDF-0001", "PDF-0080", "PDF-9999"];
  const response = await fetch(`${baseUrl}/api/questions/by-ids`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids })
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(data.questions.map((question) => question.id), ids.slice(0, 2));
  const invalid = await fetch(`${baseUrl}/api/questions/by-ids`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids: ["not-a-question-id"] })
  });
  assert.equal(invalid.status, 400);
});
