import type { Quote } from "./quote";

export function calcItemsSubtotal(q: Quote): number {
  return q.sections.reduce((sum, sec) => {
    const secSum = sec.lines.reduce((s, l) => s + l.qty * l.unitPriceSnapshot, 0);
    return sum + secSum;
  }, 0);
}

export function calcTotal(q: Quote): number {
  const itemsSubtotal = calcItemsSubtotal(q);
  return Math.max(0, itemsSubtotal + q.laborCost - q.discount);
}