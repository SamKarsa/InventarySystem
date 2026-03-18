import { exists, mkdir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { dirname } from "@tauri-apps/api/path";
import { getDbPath } from "./paths";
import type { Item } from "../models/item";
import type { Quote } from "../models/quote";
import type { Category } from "../models/category";
import type { Distribution } from "../models/distribution";

export type JsonDb = {
  meta: {
    quoteSeq: number;
  };
  items: Item[];
  quotes: Quote[];
  categories: Category[];
  distributions: Distribution[];
};

const DEFAULT_DISTRIBUTIONS: Distribution[] = [
  { id: "recepcion", name: "Recepción" },
  { id: "principal", name: "Espacio principal" },
  { id: "dulces", name: "Espacio de dulces" },
  { id: "photobooth", name: "Photobooth" },
];

const DEFAULT_DB: JsonDb = {
  meta: { quoteSeq: 1 },
  items: [],
  quotes: [],
  categories: [],
  distributions: DEFAULT_DISTRIBUTIONS,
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
      // Si el JSON ya existe pero no tiene distributions, carga los defaults
      distributions: Array.isArray(parsed?.distributions) && parsed.distributions.length > 0
        ? parsed.distributions
        : DEFAULT_DISTRIBUTIONS,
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