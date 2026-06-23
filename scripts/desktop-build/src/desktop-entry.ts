import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { exec } from "node:child_process";

// ── Resolve where the executable lives ───────────────────────────────────────
const exeDir: string = (() => {
  const ep = process.execPath;
  if (ep && (ep.endsWith(".exe") || !ep.includes("node_modules"))) {
    return path.dirname(ep);
  }
  return path.dirname(path.resolve(process.argv[1] ?? "."));
})();

// ── Set SQLite database path ──────────────────────────────────────────────────
const appDataBase =
  process.env["APPDATA"] ??
  (process.platform === "darwin"
    ? path.join(os.homedir(), "Library", "Application Support")
    : path.join(os.homedir(), ".local", "share"));
const vexonDataDir = path.join(appDataBase, "VexonStudio");
fs.mkdirSync(vexonDataDir, { recursive: true });
const dbPath = path.join(vexonDataDir, "vexon.db");
process.env["SQLITE_DB_PATH"] = dbPath;

// ── Log file (next to database) ───────────────────────────────────────────────
const logPath = path.join(vexonDataDir, "vexon-server.log");
const logStream = fs.createWriteStream(logPath, { flags: "a" });

function log(msg: string) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  process.stdout.write(line);
  logStream.write(line);
}

// Catch ALL unhandled errors and write them to the log file before exiting
process.on("uncaughtException", (err) => {
  log(`FATAL uncaughtException: ${err?.stack ?? err}`);
  logStream.end(() => process.exit(1));
});
process.on("unhandledRejection", (reason) => {
  log(`FATAL unhandledRejection: ${reason}`);
  logStream.end(() => process.exit(1));
});

// ── Set server config ─────────────────────────────────────────────────────────
const APP_PORT = 4280;
process.env["PORT"] = String(APP_PORT);
process.env["BASE_PATH"] = "/";
process.env["NODE_ENV"] = process.env["NODE_ENV"] ?? "production";

log(`Vexon Studio starting up...`);
log(`exe dir:  ${exeDir}`);
log(`db path:  ${dbPath}`);
log(`port:     ${APP_PORT}`);

// ── Import Express app ────────────────────────────────────────────────────────
import express from "express";
import cors from "cors";
import router from "../../../artifacts/api-server/src/routes/index";

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Minimal request logging (no pino — thread-stream not available in SEA)
app.use((req, _res, next) => {
  log(`${req.method} ${req.path}`);
  next();
});

// API routes
app.use("/api", router);

// ── Serve bundled frontend ────────────────────────────────────────────────────
const publicDir = path.join(exeDir, "public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
  // SPA fallback — serve index.html for all non-API routes
  app.get("*", (_req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });
} else {
  log(`WARNING: 'public/' folder not found next to executable at: ${publicDir}`);
}

// ── Start server ──────────────────────────────────────────────────────────────
const server = app.listen(APP_PORT, "127.0.0.1", () => {
  const url = `http://localhost:${APP_PORT}`;
  log(`Server listening at ${url}`);

  console.log(`\n╔═══════════════════════════════════════════════╗`);
  console.log(`║      Vexon Studio Management System v2.0      ║`);
  console.log(`╠═══════════════════════════════════════════════╣`);
  console.log(`║  Server:   ${url.padEnd(35)}║`);
  console.log(`║  Database: ${dbPath.slice(0, 35).padEnd(35)}║`);
  console.log(`║  Log file: ${logPath.slice(0, 35).padEnd(35)}║`);
  console.log(`║  Press Ctrl+C to stop the server              ║`);
  console.log(`╚═══════════════════════════════════════════════╝\n`);

  // Auto-open default browser
  const platform = os.platform();
  const openCmd =
    platform === "win32" ? `start "" "${url}"` :
    platform === "darwin" ? `open "${url}"` :
    `xdg-open "${url}"`;

  exec(openCmd, (err) => {
    if (err) {
      log(`Could not auto-open browser: ${err.message}`);
      console.log(`Open your browser at: ${url}`);
    }
  });
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    log(`ERROR: Port ${APP_PORT} is already in use. Close any other Vexon Studio window and try again.`);
    console.error(`\nPort ${APP_PORT} is already in use!\nClose any other Vexon Studio window and try again.\n`);
  } else {
    log(`ERROR: ${err.stack ?? err}`);
    console.error(err);
  }
  process.exit(1);
});

process.on("SIGINT", () => {
  log("Server stopped.");
  server.close(() => process.exit(0));
});
