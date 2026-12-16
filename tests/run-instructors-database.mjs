import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const result = spawnSync(process.execPath, [
  "--env-file=.env", "--test", path.join(root, "tests", "instructors-database.test.mjs")
], {
  cwd: root,
  env: { ...process.env, RUN_INSTRUCTOR_DB_TESTS: "1" },
  stdio: "inherit"
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
