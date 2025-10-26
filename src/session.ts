import fs from 'fs-extra';
import path from 'path';
import dayjs from 'dayjs';

export type WorkSession = {
  issueKey: string;
  startedAt: string;      // ISO
  accumulatedSec: number; // excluding current running segment
  status: 'idle'|'running'|'paused';
  lastTickAt?: string;    // ISO
  day: string;            // YYYY-MM-DD
  roundingMin: number;
};

const SESS_DIR = path.resolve('.sessions');
const SESS_FILE = path.join(SESS_DIR, 'work_session.json');

export async function loadSession(): Promise<WorkSession | null> {
  await fs.ensureDir(SESS_DIR);
  if (!(await fs.pathExists(SESS_FILE))) return null;
  return fs.readJSON(SESS_FILE);
}

export async function saveSession(s: WorkSession | null) {
  await fs.ensureDir(SESS_DIR);
  if (!s) return fs.remove(SESS_FILE);
  return fs.writeJSON(SESS_FILE, s, { spaces: 2 });
}

export function nowISO() { return new Date().toISOString(); }
export function todayStr() { return dayjs().format('YYYY-MM-DD'); }

export function roundSeconds(sec: number, roundingMin: number) {
  const unit = roundingMin * 60;
  return Math.round(sec / unit) * unit;
}

export function humanize(sec: number) {
  const h = Math.floor(sec/3600); const m = Math.round((sec%3600)/60);
  if (h && m) return `${h}h ${m}m`; if (h) return `${h}h`; return `${m}m`;
}
