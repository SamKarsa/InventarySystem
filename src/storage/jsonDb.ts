import { exists, mkdir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { dirname } from "@tauri-apps/api/path";
import { getDbPath } from "./paths";
import type { Item } from "../models/item";
import type { Quote } from "../models/quote";
import type { Category } from "../models/category";

export type JsonDb = {
  meta: {
    quoteSeq: number;
  };
  items: Item[];
  quotes: Quote[];
  categories: Category[];
};

const DEFAULT_DB: JsonDb = {
  meta: { quoteSeq: 1 },
  items: [],
  quotes: [],
  categories: [],
};

export async function ensureDb(): Promise<void> {
  const dbPath = await getDbPath();
  const fileExists = await exists(dbPath);

  if (fileExists) return;

  const dir = await dirname(dbPath);
  await mkdir(dir, { recursive: true });
  await writeTextFile(dbPath, JSON.stringify(DEFAULT_DB, null, 2));
}

export async function readDb(): Promise<JsonDb> {
  await ensureDb();
  const dbPath = await getDbPath();
  const raw = await readTextFile(dbPath);

  try {
    const parsed = JSON.parse(raw) as JsonDb;
    return {
      meta: { quoteSeq: parsed?.meta?.quoteSeq ?? DEFAULT_DB.meta.quoteSeq },
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      quotes: Array.isArray(parsed?.quotes) ? parsed.quotes : [],
      categories: Array.isArray(parsed?.categories) ? parsed.categories : [],
    };
  } catch {
    await writeDb(DEFAULT_DB);
    return DEFAULT_DB;
  }
}

export async function writeDb(db: JsonDb): Promise<void> {
  const dbPath = await getDbPath();
  await writeTextFile(dbPath, JSON.stringify(db, null, 2));
}

export async function updateDb(mutator: (db: JsonDb) => void): Promise<JsonDb> {
  const db = await readDb();
  mutator(db);
  await writeDb(db);
  return db;
}