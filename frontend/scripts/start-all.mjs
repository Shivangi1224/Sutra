import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(frontendDir, "..");

function resolvePython() {
  const candidates =
    process.platform === "win32"
      ? [path.join(repoRoot, ".venv", "Scripts", "python.exe"), "python"]
      : [path.join(repoRoot, ".venv", "bin", "python"), "python3", "python"];

  for (const candidate of candidates) {
    if (candidate.includes(path.sep)) {
      if (fs.existsSync(candidate)) return candidate;
    } else {
      return candidate;
    }
  }
  return "python";
}

const pythonBin = resolvePython();
const dbPath = process.env.LOGITHON_DB_PATH || path.join(repoRoot, "logithon.db");
const env = { ...process.env, LOGITHON_DB_PATH: dbPath };

console.log("[Sutra] Initializing & seeding SQLite database:", dbPath);
const dbInit = spawnSync(
  pythonBin,
  [
    "-c",
    "from backend.db.database import create_db_and_tables, seed_database; create_db_and_tables(); seed_database(); print('[Sutra] Database ready & seeded.')",
  ],
  { cwd: repoRoot, env, stdio: "inherit" },
);

if (dbInit.status !== 0) {
  console.error(
    "[Sutra] Database initialization failed. Ensure backend dependencies are installed in .venv (pip install -r backend/requirements.txt).",
  );
  process.exit(dbInit.status ?? 1);
}

console.log("[Sutra] Starting FastAPI backend on http://127.0.0.1:8000");
const backend = spawn(
  pythonBin,
  ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8000"],
  { cwd: repoRoot, env, stdio: "inherit" },
);

const viteBin = path.join(frontendDir, "node_modules", "vite", "bin", "vite.js");
console.log("[Sutra] Starting Vite frontend on http://127.0.0.1:3000");
const frontend = spawn(process.execPath, [viteBin, "--port", "3000"], {
  cwd: frontendDir,
  env,
  stdio: "inherit",
});

console.log("");
console.log("  Sutra x Logithon Stack Running:");
console.log("  • Frontend : http://127.0.0.1:3000");
console.log("  • Backend  : http://127.0.0.1:8000");
console.log("  • Swagger  : http://127.0.0.1:8000/docs");
console.log("  • SQLite   :", dbPath);
console.log("");

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  backend.kill("SIGTERM");
  frontend.kill("SIGTERM");
  setTimeout(() => process.exit(code), 300);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

backend.on("exit", (code) => {
  if (!shuttingDown) {
    console.error(`[Sutra] Backend exited with code ${code ?? 1}`);
    shutdown(code ?? 1);
  }
});

frontend.on("exit", (code) => {
  if (!shuttingDown) {
    console.error(`[Sutra] Frontend exited with code ${code ?? 1}`);
    shutdown(code ?? 1);
  }
});
