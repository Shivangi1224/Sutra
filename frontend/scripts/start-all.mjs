import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "..");
const parentDir = path.resolve(frontendDir, "..");

// Support both monorepo layout (../backend) and self-contained layout (./backend)
const backendRoot = fs.existsSync(path.join(parentDir, "backend", "main.py"))
  ? parentDir
  : fs.existsSync(path.join(frontendDir, "backend", "main.py"))
  ? frontendDir
  : null;

if (!backendRoot) {
  console.error(
    "[Sutra] Could not find backend/main.py in either ../backend or ./backend."
  );
  process.exit(1);
}

function isPortFree(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });
}

async function findFreePort(startPort) {
  for (let p = startPort; p < startPort + 20; p++) {
    if (await isPortFree(p)) return p;
  }
  return startPort;
}

function resolvePython() {
  const candidates =
    process.platform === "win32"
      ? [
          path.join(backendRoot, ".venv", "Scripts", "python.exe"),
          path.join(frontendDir, ".venv", "Scripts", "python.exe"),
          "python",
        ]
      : [
          path.join(backendRoot, ".venv", "bin", "python"),
          path.join(frontendDir, ".venv", "bin", "python"),
          "python3",
          "python",
        ];

  for (const candidate of candidates) {
    if (candidate.includes(path.sep)) {
      if (fs.existsSync(candidate)) return candidate;
    } else {
      return candidate;
    }
  }
  return "python";
}

function ensureBackendDeps() {
  let pythonBin = resolvePython();
  const hasDeps = spawnSync(
    pythonBin,
    ["-c", "import fastapi, uvicorn, sqlmodel"],
    { cwd: backendRoot, stdio: "ignore" }
  );

  if (hasDeps.status === 0) {
    return pythonBin;
  }

  const venvDir = path.join(backendRoot, ".venv");
  if (!fs.existsSync(venvDir)) {
    console.log("[Sutra] Creating Python virtual environment in", venvDir);
    const createVenv = spawnSync("python", ["-m", "venv", venvDir], {
      cwd: backendRoot,
      stdio: "inherit",
    });
    if (createVenv.status !== 0) {
      console.error("[Sutra] Failed to create .venv.");
      process.exit(createVenv.status ?? 1);
    }
  }

  pythonBin = resolvePython();
  const reqPath = path.join(backendRoot, "backend", "requirements.txt");
  console.log("[Sutra] Installing backend dependencies from", reqPath);
  const pipInstall = spawnSync(
    pythonBin,
    ["-m", "pip", "install", "-r", reqPath],
    { cwd: backendRoot, stdio: "inherit" }
  );
  if (pipInstall.status !== 0) {
    console.error("[Sutra] Failed to install backend requirements.");
    process.exit(pipInstall.status ?? 1);
  }
  return pythonBin;
}

const pythonBin = ensureBackendDeps();
const dbPath =
  process.env.LOGITHON_DB_PATH || path.join(backendRoot, "logithon.db");

const backendPort = await findFreePort(Number(process.env.BACKEND_PORT || 8000));
const frontendPort = await findFreePort(Number(process.env.PORT || 5173));
const backendUrl = `http://127.0.0.1:${backendPort}`;

const env = {
  ...process.env,
  LOGITHON_DB_PATH: dbPath,
  VITE_BACKEND_URL: backendUrl,
};

console.log("[Sutra] Initializing & seeding SQLite database:", dbPath);
const dbInit = spawnSync(
  pythonBin,
  [
    "-c",
    "from backend.db.database import create_db_and_tables, seed_database; create_db_and_tables(); seed_database(); print('[Sutra] Database ready & seeded.')",
  ],
  { cwd: backendRoot, env, stdio: "inherit" }
);

if (dbInit.status !== 0) {
  console.error("[Sutra] Database initialization failed.");
  process.exit(dbInit.status ?? 1);
}

console.log(`[Sutra] Starting FastAPI backend on ${backendUrl}`);
const backend = spawn(
  pythonBin,
  [
    "-m",
    "uvicorn",
    "backend.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    String(backendPort),
  ],
  { cwd: backendRoot, env, stdio: "inherit" }
);

const viteBin = path.join(frontendDir, "node_modules", "vite", "bin", "vite.js");
console.log(`[Sutra] Starting Vite frontend on http://127.0.0.1:${frontendPort}`);
const frontend = spawn(
  process.execPath,
  [viteBin, "--port", String(frontendPort), "--host", "127.0.0.1"],
  {
    cwd: frontendDir,
    env,
    stdio: "inherit",
  }
);

console.log("");
console.log("  Sutra x Logithon Stack Running:");
console.log(`  • Frontend : http://127.0.0.1:${frontendPort}`);
console.log(`  • Backend  : ${backendUrl}`);
console.log(`  • Swagger  : ${backendUrl}/docs`);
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
