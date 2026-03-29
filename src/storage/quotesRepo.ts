import { getDb } from "./db";
import type { Quote, QuoteSection, QuoteLine, QuoteStatus } from "../models/quote";

function cryptoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export type CreateQuoteInput = {
  clientName: string;
  clientContact?: string;
  eventDate?: string;
  eventType?: string;
  description?: string;
};


// ── Tipos de fila DB ──────────────────────────────────────────────────────────

type QuoteRow = {
  id: string;
  quote_number: number;
  client_name: string;
  client_contact: string | null;
  event_date: string | null;
  event_type: string | null;
  description: string | null;
  status: string;
  labor_cost: number;
  discount: number;
  created_at: string;
  updated_at: string;
};

type SectionRow = {
  id: string;
  quote_id: string;
  distribution_id: string;
  distribution_name: string;
  sort_order: number;
};

type LineRow = {
  id: string;
  section_id: string;
  item_id: string;
  name_snapshot: string;
  unit_price_snapshot: number;
  qty: number;
};

// ── Reconstrucción de objetos Quote ──────────────────────────────────────────

function buildQuotes(quoteRows: QuoteRow[], sectionRows: SectionRow[], lineRows: LineRow[]): Quote[] {
  const linesBySection = new Map<string, QuoteLine[]>();
  for (const l of lineRows) {
    if (!linesBySection.has(l.section_id)) linesBySection.set(l.section_id, []);
    linesBySection.get(l.section_id)!.push({
      id: l.id,
      itemId: l.item_id,
      nameSnapshot: l.name_snapshot,
      unitPriceSnapshot: l.unit_price_snapshot,
      qty: l.qty,
    });
  }

  const sectionsByQuote = new Map<string, QuoteSection[]>();
  for (const s of sectionRows) {
    if (!sectionsByQuote.has(s.quote_id)) sectionsByQuote.set(s.quote_id, []);
    sectionsByQuote.get(s.quote_id)!.push({
      distributionId: s.distribution_id,
      distributionName: s.distribution_name,
      lines: linesBySection.get(s.id) ?? [],
    });
  }

  return quoteRows.map((q) => ({
    id: q.id,
    quoteNumber: q.quote_number,
    clientName: q.client_name,
    clientContact: q.client_contact ?? undefined,
    eventDate: q.event_date ?? undefined,
    eventType: q.event_type ?? undefined,
    description: q.description ?? undefined,
    status: q.status as QuoteStatus,
    laborCost: q.labor_cost,
    discount: q.discount,
    sections: sectionsByQuote.get(q.id) ?? [],
    createdAt: q.created_at,
    updatedAt: q.updated_at,
  }));
}

// ── Queries ───────────────────────────────────────────────────────────────────

export async function listQuotes(): Promise<Quote[]> {
  const db = await getDb();
  const [quoteRows, sectionRows, lineRows] = await Promise.all([
    db.select<QuoteRow[]>(`SELECT * FROM quotes ORDER BY quote_number DESC`),
    db.select<SectionRow[]>(`SELECT * FROM quote_sections ORDER BY sort_order`),
    db.select<LineRow[]>(`SELECT * FROM quote_lines`),
  ]);
  return buildQuotes(quoteRows, sectionRows, lineRows);
}

export async function getQuoteById(id: string): Promise<Quote | undefined> {
  const db = await getDb();
  const [quoteRows, sectionRows, lineRows] = await Promise.all([
    db.select<QuoteRow[]>(`SELECT * FROM quotes WHERE id = ?`, [id]),
    db.select<SectionRow[]>(
      `SELECT * FROM quote_sections WHERE quote_id = ? ORDER BY sort_order`,
      [id]
    ),
    db.select<LineRow[]>(
      `SELECT ql.* FROM quote_lines ql
       JOIN quote_sections qs ON ql.section_id = qs.id
       WHERE qs.quote_id = ?`,
      [id]
    ),
  ]);
  if (!quoteRows[0]) return undefined;
  return buildQuotes(quoteRows, sectionRows, lineRows)[0];
}

export async function createQuote(input: CreateQuoteInput): Promise<Quote> {
  const db = await getDb();
  const id = cryptoId();
  const now = new Date().toISOString();

  const seqRows = await db.select<{ value: string }[]>(
    `SELECT value FROM meta WHERE key = 'quote_seq'`
  );
  const quoteNumber = Number(seqRows[0].value);

  await db.execute(
    `INSERT INTO quotes (id, quote_number, client_name, client_contact, event_date, event_type, description, status, labor_cost, discount, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'borrador', 0, 0, ?, ?)`,
    [id, quoteNumber, input.clientName.trim(), input.clientContact?.trim() || null, input.eventDate || null, input.eventType?.trim() || null, input.description?.trim() || null, now, now]
  );
  await db.execute(`UPDATE meta SET value = ? WHERE key = 'quote_seq'`, [String(quoteNumber + 1)]);

  return {
    id,
    quoteNumber,
    clientName: input.clientName.trim(),
    clientContact: input.clientContact?.trim() || undefined,
    eventDate: input.eventDate || undefined,
    eventType: input.eventType?.trim() || undefined,
    description: input.description?.trim() || undefined,
    status: "borrador",
    laborCost: 0,
    discount: 0,
    sections: [],
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateQuote(updated: Quote): Promise<Quote> {
  const db = await getDb();
  const now = new Date().toISOString();

  await db.execute(
    `UPDATE quotes
     SET client_name = ?, client_contact = ?, event_date = ?, event_type = ?, description = ?,
         status = ?, labor_cost = ?, discount = ?, updated_at = ?
     WHERE id = ?`,
    [updated.clientName, updated.clientContact || null, updated.eventDate || null,
     updated.eventType || null, updated.description || null,
     updated.status, updated.laborCost, updated.discount, now, updated.id]
  );

  // Reemplazar secciones y líneas (delete + insert)
  await db.execute(
    `DELETE FROM quote_lines WHERE section_id IN (SELECT id FROM quote_sections WHERE quote_id = ?)`,
    [updated.id]
  );
  await db.execute(`DELETE FROM quote_sections WHERE quote_id = ?`, [updated.id]);

  for (let i = 0; i < updated.sections.length; i++) {
    const section = updated.sections[i];
    const sectionId = cryptoId();
    await db.execute(
      `INSERT INTO quote_sections (id, quote_id, distribution_id, distribution_name, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [sectionId, updated.id, section.distributionId, section.distributionName, i]
    );
    for (const line of section.lines) {
      await db.execute(
        `INSERT INTO quote_lines (id, section_id, item_id, name_snapshot, unit_price_snapshot, qty)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [line.id, sectionId, line.itemId, line.nameSnapshot, line.unitPriceSnapshot, line.qty]
      );
    }
  }

  return { ...updated, updatedAt: now };
}

export async function updateQuoteStatus(id: string, status: QuoteStatus): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE quotes SET status = ?, updated_at = ? WHERE id = ?`,
    [status, new Date().toISOString(), id]
  );
}

export async function deleteQuote(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    `DELETE FROM quote_lines WHERE section_id IN (SELECT id FROM quote_sections WHERE quote_id = ?)`,
    [id]
  );
  await db.execute(`DELETE FROM quote_sections WHERE quote_id = ?`, [id]);
  await db.execute(`DELETE FROM quotes WHERE id = ?`, [id]);
}

export async function getBookedQtysOnDate(
  eventDate: string,
  excludeQuoteId: string
): Promise<Map<string, number>> {
  const db = await getDb();
  const rows = await db.select<{ item_id: string; total: number }[]>(
    `SELECT ql.item_id, CAST(SUM(ql.qty) AS INTEGER) as total
     FROM quote_lines ql
     JOIN quote_sections qs ON ql.section_id = qs.id
     JOIN quotes q ON qs.quote_id = q.id
     WHERE q.event_date = ?
       AND q.status = 'confirmada'
       AND q.id != ?
     GROUP BY ql.item_id`,
    [eventDate, excludeQuoteId]
  );
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.item_id, r.total);
  return map;
}

export async function confirmQuote(quoteId: string): Promise<void> {
  const db = await getDb();

  const quotes = await db.select<QuoteRow[]>(`SELECT * FROM quotes WHERE id = ?`, [quoteId]);
  const quote = quotes[0];
  if (!quote) throw new Error("Cotización no encontrada");
  if (quote.status !== "borrador" && quote.status !== "enviada") {
    throw new Error("Solo se pueden confirmar cotizaciones en borrador o enviadas");
  }
  if (!quote.event_date) {
    throw new Error("La cotización debe tener una fecha de evento para poder confirmarse");
  }

  const lineRows = await db.select<LineRow[]>(
    `SELECT ql.* FROM quote_lines ql
     JOIN quote_sections qs ON ql.section_id = qs.id
     WHERE qs.quote_id = ?`,
    [quoteId]
  );

  if (lineRows.length === 0) {
    throw new Error("La cotización no tiene items agregados");
  }

  // Sumar cantidades por item en esta cotización
  const itemQtys = new Map<string, number>();
  for (const l of lineRows) {
    itemQtys.set(l.item_id, (itemQtys.get(l.item_id) ?? 0) + l.qty);
  }

  // Verificar disponibilidad por fecha (vs otras cotizaciones confirmadas ese día)
  for (const [itemId, qty] of itemQtys) {
    const itemRows = await db.select<{ name: string; stock: number }[]>(
      `SELECT name, stock FROM items WHERE id = ?`,
      [itemId]
    );
    if (!itemRows[0]) continue;

    const bookedRows = await db.select<{ total: number }[]>(
      `SELECT COALESCE(SUM(ql.qty), 0) as total
       FROM quote_lines ql
       JOIN quote_sections qs ON ql.section_id = qs.id
       JOIN quotes q ON qs.quote_id = q.id
       WHERE ql.item_id = ?
         AND q.event_date = ?
         AND q.status = 'confirmada'
         AND q.id != ?`,
      [itemId, quote.event_date, quoteId]
    );
    const booked = bookedRows[0]?.total ?? 0;

    if (booked + qty > itemRows[0].stock) {
      throw new Error(
        `"${itemRows[0].name}" no tiene disponibilidad para esa fecha (stock total: ${itemRows[0].stock}, ya reservado ese día: ${booked}, requerido: ${qty})`
      );
    }
  }

  await db.execute(
    `UPDATE quotes SET status = 'confirmada', updated_at = ? WHERE id = ?`,
    [new Date().toISOString(), quoteId]
  );
}

export type FinalizeEntry = {
  itemId: string;
  usedQty: number;
  returnedQty: number;
};

export async function finalizeQuote(quoteId: string, entries: FinalizeEntry[]): Promise<void> {
  const db = await getDb();

  const rows = await db.select<{ status: string }[]>(
    `SELECT status FROM quotes WHERE id = ?`,
    [quoteId]
  );
  if (!rows[0]) throw new Error("Cotización no encontrada");
  if (rows[0].status !== "confirmada") {
    throw new Error("Solo se pueden finalizar cotizaciones confirmadas");
  }

  // Restar del stock los items que no volvieron (dañados/perdidos)
  for (const entry of entries) {
    const lost = entry.usedQty - entry.returnedQty;
    if (lost > 0) {
      await db.execute(`UPDATE items SET stock = stock - ? WHERE id = ?`, [lost, entry.itemId]);
    }
  }

  await db.execute(
    `UPDATE quotes SET status = 'finalizada', updated_at = ? WHERE id = ?`,
    [new Date().toISOString(), quoteId]
  );
}
