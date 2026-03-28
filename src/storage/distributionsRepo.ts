import { getDb } from "./db";
import type { Distribution } from "../models/distribution";

function cryptoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export async function listDistributions(): Promise<Distribution[]> {
  const db = await getDb();
  return db.select<Distribution[]>(`SELECT id, name FROM distributions`);
}

export async function createDistribution(name: string): Promise<Distribution> {
  const db = await getDb();
  const id = cryptoId();
  await db.execute(`INSERT INTO distributions (id, name) VALUES (?, ?)`, [id, name.trim()]);
  return { id, name: name.trim() };
}

export async function deleteDistribution(id: string): Promise<void> {
  const db = await getDb();
  const rows = await db.select<{ count: number }[]>(
    `SELECT COUNT(*) as count FROM quote_sections WHERE distribution_id = ?`,
    [id]
  );
  if (rows[0].count > 0) {
    throw new Error("Esta distribución está siendo usada en una o más cotizaciones y no puede eliminarse");
  }
  await db.execute(`DELETE FROM distributions WHERE id = ?`, [id]);
}
