import { exists, mkdir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { dirname } from "@tauri-apps/api/path";
import { getDbPath } from "./paths";
import type { Item } from "../models/item";
import type { Quote } from "../models/quote";

export type JsonDb = {
  meta: {
    quoteSeq: number;
  };
  items: Item[];
  quotes: Quote[];
};

const DEFAULT_DB: JsonDb = {
  meta: { quoteSeq: 1 },
  items: [],
  quotes: [],
};

/**
 * Asegura que el archivo JSON exista. Si no existe, crea carpeta + archivo con DEFAULT_DB.
 */
export async function ensureDb(): Promise<void> {
  const dbPath = await getDbPath();
  const fileExists = await exists(dbPath);

  if (fileExists) return;

  // crear carpeta si no existe
  const dir = await dirname(dbPath);
  await mkdir(dir, { recursive: true });

  // crear archivo inicial
  await writeTextFile(dbPath, JSON.stringify(DEFAULT_DB, null, 2));
}

/**
 * Lee la DB completa (asegurando que exista).
 */
export async function readDb(): Promise<JsonDb> {
  await ensureDb();
  const dbPath = await getDbPath();

  const raw = await readTextFile(dbPath);

  try {
    const parsed = JSON.parse(raw) as JsonDb;

    // fallback por si el archivo existe pero le faltan llaves
    return {
      meta: { quoteSeq: parsed?.meta?.quoteSeq ?? DEFAULT_DB.meta.quoteSeq },
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      quotes: Array.isArray(parsed?.quotes) ? parsed.quotes : [],
    };
  } catch {
    // si el JSON está corrupto, lo reiniciamos (mejor que romper la app)
    await writeDb(DEFAULT_DB);
    return DEFAULT_DB;
  }
}

/**
 * Escribe la DB completa.
 */
export async function writeDb(db: JsonDb): Promise<void> {
  const dbPath = await getDbPath();
  await writeTextFile(dbPath, JSON.stringify(db, null, 2));
}

/**
 * Helper: lee, modifica y guarda de forma atómica a nivel de app.
 */
export async function updateDb(mutator: (db: JsonDb) => void): Promise<JsonDb> {
  const db = await readDb();
  mutator(db);
  await writeDb(db);
  return db;
}