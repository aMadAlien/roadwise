import { copyFile, cp, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const deploymentRoot = path.resolve(root, "deployment", "roadwise");
const deploymentParent = path.resolve(root, "deployment");

const requiredFiles = [
  ".env.example",
  "analytics.css",
  "analytics.html",
  "analytics.js",
  "available-topics.js",
  "db/001_create_users.sql",
  "db/002_add_telegram_sessions.sql",
  "db/003_add_user_storage.sql",
  "db/database.mjs",
  "db/migrate.mjs",
  "ecosystem.config.cjs",
  "instructors-api.mjs",
  "package-lock.json",
  "package.json",
  "prisma/schema.prisma",
  "robots.txt",
  "schools-api.mjs",
  "seo.css",
  "server.mjs",
  "telegram-login.mjs",
  "user-data.mjs"
];
const requiredDirectories = [
  "dist",
  "dist-test",
  "images",
  "prisma/migrations",
  "questions.by-topic"
];

if (deploymentRoot === root || !deploymentRoot.startsWith(`${deploymentParent}${path.sep}`)) {
  throw new Error("Unsafe deployment output path.");
}

for (const relativePath of requiredFiles) {
  const filePath = path.join(root, relativePath);
  if (!(await stat(filePath)).isFile()) throw new Error(`Required deployment file is missing: ${relativePath}`);
}

for (const relativePath of requiredDirectories) {
  if (!(await stat(path.join(root, relativePath))).isDirectory()) {
    throw new Error(`Required deployment directory is missing: ${relativePath}`);
  }
}

await rm(deploymentRoot, { recursive: true, force: true });
await mkdir(deploymentRoot, { recursive: true });

for (const relativePath of requiredFiles) {
  const destination = path.join(deploymentRoot, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(path.join(root, relativePath), destination);
}

for (const relativePath of requiredDirectories) {
  const destination = path.join(deploymentRoot, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(path.join(root, relativePath), destination, { recursive: true });
}

const optionalConfig = "nginx.roadwise.conf";
try {
  if ((await stat(path.join(root, optionalConfig))).isFile()) {
    await copyFile(path.join(root, optionalConfig), path.join(deploymentRoot, optionalConfig));
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const files = [];
async function collectFiles(directory, relativeDirectory = "") {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relativePath = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) await collectFiles(path.join(directory, entry.name), relativePath);
    else files.push(relativePath);
  }
}
await collectFiles(deploymentRoot);
await writeFile(
  path.join(deploymentRoot, "DEPLOYMENT_MANIFEST.txt"),
  `Roadwise deployment package\nGenerated: ${new Date().toISOString()}\n\n${files.sort().join("\n")}\n`,
  "utf8"
);

console.log(`Deployment package ready: ${path.relative(root, deploymentRoot)}`);
console.log(`${files.length} required files copied. .env, analytics.json, node_modules, tests and docs are excluded.`);
