import { getDb } from "./db";
import type { Category } from "../models/category";

function cryptoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export async function listCategories(): Promise<Category[]> {
  const db = await getDb();
  return db.select<Category[]>(`SELECT id, name FROM categories ORDER BY name`);
}

export async function createCategory(name: string): Promise<Category> {
  const db = await getDb();
  const id = cryptoId();
  await db.execute(`INSERT INTO categories (id, name) VALUES (?, ?)`, [id, name.trim()]);
  return { id, name: name.trim() };
}

export async function deleteCategory(id: string): Promise<void> {
  const db = await getDb();
  // Desasociar items que tenían esta categoría
  await db.execute(`UPDATE items SET category_id = NULL WHERE category_id = ?`, [id]);
  await db.execute(`DELETE FROM categories WHERE id = ?`, [id]);
}
