import { readDb, updateDb } from "./jsonDb";
import type { Quote, QuoteStatus } from "../models/quote";

function cryptoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export type CreateQuoteInput = {
  clientName: string;
  clientContact?: string;
  eventDate?: string;
};

export async function listQuotes(): Promise<Quote[]> {
  const db = await readDb();
  // Orden por número de cotización descendente (más reciente primero)
  return [...db.quotes].sort((a, b) => b.quoteNumber - a.quoteNumber);
}

export async function getQuoteById(id: string): Promise<Quote | undefined> {
  const db = await readDb();
  return db.quotes.find((q) => q.id === id);
}

export async function createQuote(input: CreateQuoteInput): Promise<Quote> {
  let quote!: Quote;

  await updateDb((db) => {
    const quoteNumber = db.meta.quoteSeq;
    db.meta.quoteSeq += 1;

    quote = {
      id: cryptoId(),
      quoteNumber,
      clientName: input.clientName.trim(),
      clientContact: input.clientContact?.trim() || undefined,
      eventDate: input.eventDate || undefined,
      status: "borrador",
      laborCost: 0,
      discount: 0,
      sections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.quotes.push(quote);
  });

  return quote;
}

export async function updateQuote(updated: Quote): Promise<Quote> {
  await updateDb((db) => {
    const idx = db.quotes.findIndex((q) => q.id === updated.id);
    if (idx === -1) throw new Error("Cotización no encontrada");

    db.quotes[idx] = {
      ...updated,
      updatedAt: new Date().toISOString(),
    };
  });

  return updated;
}

export async function updateQuoteStatus(id: string, status: QuoteStatus): Promise<void> {
  await updateDb((db) => {
    const idx = db.quotes.findIndex((q) => q.id === id);
    if (idx === -1) throw new Error("Cotización no encontrada");

    db.quotes[idx].status = status;
    db.quotes[idx].updatedAt = new Date().toISOString();
  });
}

export async function deleteQuote(id: string): Promise<void> {
  await updateDb((db) => {
    db.quotes = db.quotes.filter((q) => q.id !== id);
  });
}

export async function confirmQuote(quoteId: string): Promise<void> {
  await updateDb((db) => {
    const quoteIdx = db.quotes.findIndex((q) => q.id === quoteId);
    if (quoteIdx === -1) throw new Error("Cotización no encontrada");

    const quote = db.quotes[quoteIdx];
    if (quote.status !== "borrador" && quote.status !== "enviada") {
      throw new Error("Solo se pueden confirmar cotizaciones en borrador o enviadas");
    }
    if (quote.sections.length === 0 || quote.sections.every((s) => s.lines.length === 0)) {
      throw new Error("La cotización no tiene items agregados");
    }

    // Sumar cantidades por item en todas las secciones
    const itemQtys = new Map<string, number>();
    for (const section of quote.sections) {
      for (const line of section.lines) {
        itemQtys.set(line.itemId, (itemQtys.get(line.itemId) ?? 0) + line.qty);
      }
    }

    // Verificar stock suficiente
    for (const [itemId, qty] of itemQtys) {
      const item = db.items.find((i) => i.id === itemId);
      if (!item) continue;
      if (item.stock < qty) {
        throw new Error(`Stock insuficiente para "${item.name}" (disponible: ${item.stock}, requerido: ${qty})`);
      }
    }

    // Descontar stock
    for (const [itemId, qty] of itemQtys) {
      const itemIdx = db.items.findIndex((i) => i.id === itemId);
      if (itemIdx !== -1) db.items[itemIdx].stock -= qty;
    }

    db.quotes[quoteIdx].status = "confirmada";
    db.quotes[quoteIdx].updatedAt = new Date().toISOString();
  });
}

export type ReturnEntry = {
  itemId: string;
  returnedQty: number;
};

export async function finalizeQuote(quoteId: string, returns: ReturnEntry[]): Promise<void> {
  await updateDb((db) => {
    const quoteIdx = db.quotes.findIndex((q) => q.id === quoteId);
    if (quoteIdx === -1) throw new Error("Cotización no encontrada");

    if (db.quotes[quoteIdx].status !== "confirmada") {
      throw new Error("Solo se pueden finalizar cotizaciones confirmadas");
    }

    // Devolver stock de retornables
    for (const ret of returns) {
      if (ret.returnedQty <= 0) continue;
      const itemIdx = db.items.findIndex((i) => i.id === ret.itemId);
      if (itemIdx !== -1) db.items[itemIdx].stock += ret.returnedQty;
    }

    db.quotes[quoteIdx].status = "finalizada";
    db.quotes[quoteIdx].updatedAt = new Date().toISOString();
  });
}