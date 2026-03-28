import { getDb } from "./db";
import type { Item, ItemStatus, ItemType } from "../models/item";

function cryptoId(): string {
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

type ItemRow = {
  id: string;
  name: string;
  type: string;
  status: string;
  stock: number;
  unit_price: number;
  notes: string | null;
  category_id: string | null;
};

function rowToItem(row: ItemRow): Item {
  return {
    id: row.id,
    name: row.name,
    type: row.type as ItemType,
    status: row.status as ItemStatus,
    stock: row.stock,
    unitPrice: row.unit_price,
    notes: row.notes ?? undefined,
    categoryId: row.category_id ?? undefined,
  };
}

export async function listItems(): Promise<Item[]> {
  const db = await getDb();
  const rows = await db.select<ItemRow[]>(`SELECT * FROM items ORDER BY name`);
  return rows.map(rowToItem);
}

export async function getItemById(id: string): Promise<Item | undefined> {
  const db = await getDb();
  const rows = await db.select<ItemRow[]>(`SELECT * FROM items WHERE id = ?`, [id]);
  return rows[0] ? rowToItem(rows[0]) : undefined;
}

export async function createItem(input: CreateItemInput): Promise<Item> {
  const db = await getDb();
  const id = cryptoId();
  await db.execute(
    `INSERT INTO items (id, name, type, status, stock, unit_price, notes, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.name.trim(), input.type, input.status, input.stock, input.unitPrice, input.notes?.trim() || null, input.categoryId || null]
  );
  return {
    id,
    name: input.name.trim(),
    type: input.type,
    status: input.status,
    stock: input.stock,
    unitPrice: input.unitPrice,
    notes: input.notes?.trim() || undefined,
    categoryId: input.categoryId || undefined,
  };
}

export async function updateItem(updated: Item): Promise<Item> {
  const db = await getDb();
  await db.execute(
    `UPDATE items SET name = ?, type = ?, status = ?, stock = ?, unit_price = ?, notes = ?, category_id = ? WHERE id = ?`,
    [updated.name.trim(), updated.type, updated.status, updated.stock, updated.unitPrice, updated.notes?.trim() || null, updated.categoryId || null, updated.id]
  );
  return updated;
}

export async function deleteItem(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM items WHERE id = ?`, [id]);
}
