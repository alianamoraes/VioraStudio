import { spawn } from "node:child_process";
import { promises as fs, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const BIN_DIR = path.join(process.cwd(), "bin");

export function ytDlpPath(): string {
  return process.env.YTDLP_PATH || path.join(BIN_DIR, "yt-dlp");
}

export function ffmpegDir(): string {
  return process.env.FFMPEG_DIR || BIN_DIR;
}

export function spawnEnv(): NodeJS.ProcessEnv {
  const extra = [BIN_DIR, "/usr/local/bin", `${process.env.HOME ?? "/root"}/bin`].join(":");
  return { ...process.env, PATH: `${process.env.PATH ?? ""}:${extra}` };
}

const gCookies = globalThis as typeof globalThis & { __tdCookiesFile?: string };

export function ytCookiesArgs(): string[] {
  const filePath = process.env.YT_COOKIES_FILE?.trim();
  if (filePath) return ["--cookies", filePath];
  const raw = process.env.YT_COOKIES;
  if (raw && raw.includes("\t")) {
    if (!gCookies.__tdCookiesFile) {
      const dest = path.join(os.tmpdir(), "viora-yt-cookies.txt");
      try {
        writeFileSync(dest, raw, { mode: 0o600 });
        gCookies.__tdCookiesFile = dest;
      } catch {
        return [];
      }
    }
    return ["--cookies", gCookies.__tdCookiesFile];
  }
  return [];
}

async function executable(p: string): Promise<boolean> {
  try {
    await fs.access(p, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function toolsReady(): Promise<boolean> {
  return (
    (await executable(ytDlpPath())) &&
    (await executable(path.join(ffmpegDir(), "ffmpeg")))
  );
}

const g = globalThis as typeof globalThis & { __tdToolsSetup?: Promise<boolean> };

export function ensureTools(): Promise<boolean> {
  if (!g.__tdToolsSetup) {
    const run = (async () => {
      if (await toolsReady()) return true;
      const script = path.join(process.cwd(), "scripts", "setup-tools.sh");
      return await new Promise<boolean>((resolve) => {
        const child = spawn("bash", [script], {
          cwd: process.cwd(),
          stdio: "ignore",
          detached: true,
        });
        const timer = setTimeout(() => resolve(false), 300_000);
        child.on("close", async (code) => {
          clearTimeout(timer);
          resolve(code === 0 && (await toolsReady()));
        });
        child.on("error", () => {
          clearTimeout(timer);
          resolve(false);
        });
        child.unref();
      });
    })();
    g.__tdToolsSetup = run.then((ok) => {
      if (!ok) g.__tdToolsSetup = undefined;
      return ok;
    });
  }
  return g.__tdToolsSetup;
}