import { readDb, updateDb } from "./jsonDb";
import type { Category } from "../models/category";

function cryptoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export async function listCategories(): Promise<Category[]> {
  const db = await readDb();
  return [...db.categories].sort((a, b) => a.name.localeCompare(b.name));
}

export async function createCategory(name: string): Promise<Category> {
  const category: Category = {
    id: cryptoId(),
    name: name.trim(),
  };

  await updateDb((db) => {
    db.categories.push(category);
  });

  return category;
}

export async function deleteCategory(id: string): Promise<void> {
  await updateDb((db) => {
    db.categories = db.categories.filter((c) => c.id !== id);
    // Quitar la categoría de los items que la tenían
    db.items = db.items.map((item) =>
      item.categoryId === id ? { ...item, categoryId: undefined } : item
    );
  });
}