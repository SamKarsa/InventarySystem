import { readDb, updateDb } from "./jsonDb";
import type { Distribution } from "../models/distribution";

function cryptoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export async function listDistributions(): Promise<Distribution[]> {
  const db = await readDb();
  return [...db.distributions];
}

export async function createDistribution(name: string): Promise<Distribution> {
  const distribution: Distribution = {
    id: cryptoId(),
    name: name.trim(),
  };

  await updateDb((db) => {
    db.distributions.push(distribution);
  });

  return distribution;
}

export async function deleteDistribution(id: string): Promise<void> {
  await updateDb((db) => {
    const usedInQuote = db.quotes.some((q) =>
      q.sections.some((s) => s.distributionId === id)
    );
    if (usedInQuote) {
      throw new Error("Esta distribución está siendo usada en una o más cotizaciones y no puede eliminarse");
    }
    db.distributions = db.distributions.filter((d) => d.id !== id);
  });
}