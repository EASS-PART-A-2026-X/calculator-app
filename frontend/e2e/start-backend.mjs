// Starts the real backend for e2e tests on a fresh temporary SQLite file.
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = process.env.E2E_BACKEND_PORT || "8010";
const dbFile = join(tmpdir(), "autorun-e2e.db");
rmSync(dbFile, { force: true });

const child = spawn("uv", ["run", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", port], {
  cwd: new URL("../../backend", import.meta.url),
  env: { ...process.env, DATABASE_URL: `sqlite:///${dbFile.replaceAll("\\", "/")}` },
  stdio: "inherit",
  shell: process.platform === "win32",
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
