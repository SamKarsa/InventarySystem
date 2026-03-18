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