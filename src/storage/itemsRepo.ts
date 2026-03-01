import { readDb, updateDb } from "./jsonDb";
import type { Item, ItemStatus, ItemType } from "../models/item";

function cryptoId(): string {
  // En navegadores modernos / WebView: crypto.randomUUID() existe
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export type CreateItemInput = {
  name: string;
  type: ItemType;
  status: ItemStatus;
  stock: number;
  unitPrice: number;
  notes?: string;
  categoryId?: string;
};

export async function listItems(): Promise<Item[]> {
  const db = await readDb();
  // Orden básico por nombre
  return [...db.items].sort((a, b) => a.name.localeCompare(b.name));
}

export async function getItemById(id: string): Promise<Item | undefined> {
  const db = await readDb();
  return db.items.find((i) => i.id === id);
}

export async function createItem(input: CreateItemInput): Promise<Item> {
  const item: Item = {
    id: cryptoId(),
    name: input.name.trim(),
    type: input.type,
    status: input.status,
    stock: input.stock,
    unitPrice: input.unitPrice,
    notes: input.notes?.trim() || undefined,
    categoryId: input.categoryId,
  };

  await updateDb((db) => {
    db.items.push(item);
  });

  return item;
}

export async function updateItem(updated: Item): Promise<Item> {
  await updateDb((db) => {
    const idx = db.items.findIndex((i) => i.id === updated.id);
    if (idx === -1) throw new Error("Item no encontrado");

    db.items[idx] = {
      ...updated,
      name: updated.name.trim(),
      notes: updated.notes?.trim() || undefined,
    };
  });

  return updated;
}

export async function deleteItem(id: string): Promise<void> {
  await updateDb((db) => {
    db.items = db.items.filter((i) => i.id !== id);
  });
}