import { useEffect, useState, useMemo } from "react";
import type { Quote, QuoteSection, QuoteLine } from "../../models/quote";
import type { Item } from "../../models/item";
import type { Distribution } from "../../models/distribution";
import type { Category } from "../../models/category";
import { getQuoteById, updateQuote, confirmQuote, finalizeQuote, getBookedQtysOnDate } from "../../storage/quotesRepo";
import type { FinalizeEntry } from "../../storage/quotesRepo";
import { downloadQuotePdf } from "./QuotePdf";
import { listItems } from "../../storage/itemsRepo";
import { listDistributions } from "../../storage/distributionsRepo";
import { ask } from "@tauri-apps/plugin-dialog";
import { listCategories } from "../../storage/categoriesRepo";
import { calcItemsSubtotal, calcTotal } from "../../models/quoteCalc";

function cryptoId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

interface QuoteDetailPageProps {
  quoteId: string;
  onBack: () => void;
}

// ── Sub-componente: línea de item dentro de una sección ──────────────────────
function QuoteLineRow({
  line,
  maxQty,
  onChangeQty,
  onRemove,
}: {
  line: QuoteLine;
  maxQty: number;
  onChangeQty: (qty: string) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const atMax = line.qty >= maxQty;
  const displayValue = draft !== null ? draft : String(line.qty);

  return (
    <tr className="group hover:bg-stone-50 transition-colors">
      <td className="py-2.5 px-3 text-sm text-stone-800 max-w-[200px] truncate" title={line.nameSnapshot}>
        {line.nameSnapshot}
      </td>
      <td className="py-2.5 px-3 text-sm text-stone-500 text-right">
        ${line.unitPriceSnapshot.toLocaleString("es-MX")}
      </td>
      <td className="py-2.5 px-3">
        <div className="flex flex-col items-center gap-0.5">
          <input
            type="number"
            min={1}
            max={maxQty}
            value={displayValue}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => {
              setDraft(String(line.qty));
              e.target.select();
            }}
            onBlur={() => {
              onChangeQty(draft ?? String(line.qty));
              setDraft(null);
            }}
            className={`w-16 text-center px-2 py-1 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition ${atMax ? "border-amber-300 bg-amber-50" : "border-stone-200"}`}
          />
          {atMax && (
            <span className="text-[10px] text-amber-500 leading-none">máx. {maxQty}</span>
          )}
        </div>
      </td>
      <td className="py-2.5 px-3 text-sm font-medium text-stone-800 text-right">
        ${(line.qty * line.unitPriceSnapshot).toLocaleString("es-MX")}
      </td>
      <td className="py-2.5 px-3">
        <button
          onClick={onRemove}
          className="p-1 rounded text-stone-300 hover:text-red-500 hover:bg-red-50 transition-all"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </td>
    </tr>
  );
}

// ── Sub-componente: sección de distribución ──────────────────────────────────
function SectionBlock({
  section,
  allItems,
  categories,
  isLocked,
  bookedQtys,
  onUpdateLines,
  onRemoveSection,
}: {
  section: QuoteSection;
  allItems: Item[];
  categories: Category[];
  isLocked: boolean;
  bookedQtys: Map<string, number>;
  onUpdateLines: (lines: QuoteLine[]) => void;
  onRemoveSection: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [showItemPicker, setShowItemPicker] = useState(false);

  const subtotal = section.lines.reduce((s, l) => s + l.qty * l.unitPriceSnapshot, 0);

  function effectiveStock(item: Item): number {
    return item.stock - (bookedQtys.get(item.id) ?? 0);
  }

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    return allItems.filter(
      (i) =>
        i.status === "disponible" &&
        effectiveStock(i) > 0 &&
        (filterCategory === "" || i.categoryId === filterCategory) &&
        (q === "" || i.name.toLowerCase().includes(q))
    );
  }, [allItems, search, filterCategory, bookedQtys]);

  function addItem(item: Item) {
    const existing = section.lines.find((l) => l.itemId === item.id);
    if (existing) {
      if (existing.qty >= effectiveStock(item)) return;
      onUpdateLines(
        section.lines.map((l) =>
          l.itemId === item.id ? { ...l, qty: l.qty + 1 } : l
        )
      );
    } else {
      const newLine: QuoteLine = {
        id: cryptoId(),
        itemId: item.id,
        nameSnapshot: item.name,
        unitPriceSnapshot: item.unitPrice,
        qty: 1,
      };
      onUpdateLines([...section.lines, newLine]);
    }
    setSearch("");
    setFilterCategory("");
    setShowItemPicker(false);
  }

  function updateQty(lineId: string, value: string) {
    const line = section.lines.find((l) => l.id === lineId);
    const item = line ? allItems.find((i) => i.id === line.itemId) : null;
    const maxQty = item ? effectiveStock(item) : 1;
    const qty = Math.min(Math.max(1, Number(value) || 1), maxQty);
    onUpdateLines(section.lines.map((l) => (l.id === lineId ? { ...l, qty } : l)));
  }

  function removeLine(lineId: string) {
    onUpdateLines(section.lines.filter((l) => l.id !== lineId));
  }

  return (
    <div className="bg-white rounded-xl border border-stone-100 overflow-hidden">
      {/* Section header */}
      <div className="flex items-center justify-between px-5 py-3.5 bg-stone-50 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-400">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
          </svg>
          <span className="font-semibold text-stone-700 text-sm">{section.distributionName}</span>
          <span className="text-xs text-stone-400">({section.lines.length} {section.lines.length === 1 ? "item" : "items"})</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-stone-800">${subtotal.toLocaleString("es-MX")}</span>
          <button
            onClick={onRemoveSection}
            disabled={isLocked}
            className="p-1 rounded text-stone-300 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-0 disabled:pointer-events-none"
            title="Eliminar sección"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          </button>
        </div>
      </div>

      {/* Lines table */}
      {section.lines.length > 0 && (
        <table className="w-full text-sm table-fixed">
          <thead>
            <tr className="border-b border-stone-50">
              <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-3 py-2">Item</th>
              <th className="text-right text-xs font-semibold text-stone-400 uppercase tracking-wide px-3 py-2 w-32">Precio unit.</th>
              <th className="text-center text-xs font-semibold text-stone-400 uppercase tracking-wide px-3 py-2 w-24">Cant.</th>
              <th className="text-right text-xs font-semibold text-stone-400 uppercase tracking-wide px-3 py-2 w-32">Subtotal</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {section.lines.map((line) => (
              <QuoteLineRow
                key={line.id}
                line={line}
                maxQty={(() => { const it = allItems.find((i) => i.id === line.itemId); return it ? effectiveStock(it) : 1; })()}
                onChangeQty={(v) => updateQty(line.id, v)}
                onRemove={() => removeLine(line.id)}
              />
            ))}
          </tbody>
        </table>
      )}

      {/* Add item */}
      <div className="px-4 py-3 border-t border-stone-50">
        {isLocked ? null : showItemPicker ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  autoFocus
                  placeholder="Buscar item..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 pr-4 py-2 text-sm border border-stone-200 rounded-lg placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
                />
              </div>
              {categories.length > 0 && (
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="py-2 px-2 text-sm bg-white border border-stone-200 rounded-lg text-stone-600 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
                >
                  <option value="">Todas</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="max-h-40 overflow-y-auto flex flex-col gap-0.5">
              {filteredItems.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-3">No hay items disponibles</p>
              ) : (
                filteredItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => addItem(item)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-amber-50 transition-colors text-left"
                  >
                    <span className="text-sm text-stone-700 truncate">{item.name}</span>
                    <span className="text-xs text-stone-400 shrink-0 ml-2">${item.unitPrice.toLocaleString("es-MX")}</span>
                  </button>
                ))
              )}
            </div>
            <button
              onClick={() => { setShowItemPicker(false); setSearch(""); setFilterCategory(""); }}
              className="text-xs text-stone-400 hover:text-stone-600 transition-colors text-center"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowItemPicker(true)}
            className="flex items-center gap-1.5 text-sm text-amber-500 hover:text-amber-600 transition-colors"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Agregar item
          </button>
        )}

      </div>
    </div>
  );
}

// ── Página principal ─────────────────────────────────────────────────────────
export default function QuoteDetailPage({ quoteId, onBack }: QuoteDetailPageProps) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [distributions, setDistributions] = useState<Distribution[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edición de datos del cliente
  const [editingClient, setEditingClient] = useState(false);
  const [clientForm, setClientForm] = useState({ clientName: "", clientContact: "", eventDate: "", eventType: "", description: "" });

  // Agregar distribución
  const [showDistPicker, setShowDistPicker] = useState(false);

  // Costos
  const [laborCost, setLaborCost] = useState("");
  const [discount, setDiscount] = useState("");

  // Disponibilidad por fecha
  const [bookedQtys, setBookedQtys] = useState<Map<string, number>>(new Map());

  // Acciones de ciclo de vida
  const [confirming, setConfirming] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showFinalizeForm, setShowFinalizeForm] = useState(false);
  const [returnEntries, setReturnEntries] = useState<{ itemId: string; name: string; usedQty: number; returnedQty: number; isConsumable: boolean }[]>([]);
  const [finalizing, setFinalizing] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        const [q, its, dists, cats] = await Promise.all([
          getQuoteById(quoteId),
          listItems(),
          listDistributions(),
          listCategories(),
        ]);
        if (q) {
          setQuote(q);
          setClientForm({
            clientName: q.clientName,
            clientContact: q.clientContact ?? "",
            eventDate: q.eventDate ?? "",
            eventType: q.eventType ?? "",
            description: q.description ?? "",
          });
          setLaborCost(q.laborCost > 0 ? String(q.laborCost) : "");
          setDiscount(q.discount > 0 ? String(q.discount) : "");
          if (q.eventDate) {
            const booked = await getBookedQtysOnDate(q.eventDate, q.id);
            setBookedQtys(booked);
          }
        }
        setItems(its);
        setDistributions(dists);
        setCategories(cats);
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [quoteId]);

  // Guarda automáticamente cuando cambian las secciones
  async function saveQuote(updated: Quote) {
    setSaving(true);
    try {
      await updateQuote(updated);
      setQuote(updated);
    } finally {
      setSaving(false);
    }
  }

  function updateSections(sections: QuoteSection[]) {
    if (!quote) return;
    saveQuote({ ...quote, sections });
  }

  function addDistribution(dist: Distribution) {
    if (!quote) return;
    const already = quote.sections.find((s) => s.distributionId === dist.id);
    if (already) return;
    const newSection: QuoteSection = {
      distributionId: dist.id,
      distributionName: dist.name,
      lines: [],
    };
    updateSections([...quote.sections, newSection]);
    setShowDistPicker(false);
  }

  async function removeSection(distributionId: string) {
    if (!quote) return;
    const yes = await ask("¿Eliminar esta sección?", { title: "Confirmar", kind: "warning" });
    if (!yes) return;
    updateSections(quote.sections.filter((s) => s.distributionId !== distributionId));
  }

  function updateSectionLines(distributionId: string, lines: QuoteLine[]) {
    if (!quote) return;
    updateSections(
      quote.sections.map((s) => (s.distributionId === distributionId ? { ...s, lines } : s))
    );
  }

  async function saveClientInfo() {
    if (!quote) return;
    await saveQuote({
      ...quote,
      clientName: clientForm.clientName.trim(),
      clientContact: clientForm.clientContact.trim() || undefined,
      eventDate: clientForm.eventDate || undefined,
      eventType: clientForm.eventType.trim() || undefined,
      description: clientForm.description.trim() || undefined,
    });
    setEditingClient(false);
  }

  async function saveCosts() {
    if (!quote) return;
    const lab = Number(laborCost) || 0;
    const sub = calcItemsSubtotal(quote);
    const maxDiscount = sub + lab;
    let disc = Number(discount) || 0;
    if (disc > maxDiscount) {
      disc = maxDiscount;
      setDiscount(disc > 0 ? String(disc) : "");
    }
    await saveQuote({
      ...quote,
      laborCost: lab,
      discount: disc,
    });
  }

  // Auto-guardar costos con debounce al escribir
  useEffect(() => {
    if (!quote || quote.status === "confirmada" || quote.status === "finalizada") return;
    if ((Number(laborCost) || 0) === quote.laborCost && (Number(discount) || 0) === quote.discount) return;
    const timer = setTimeout(saveCosts, 600);
    return () => clearTimeout(timer);
  }, [laborCost, discount]);

  async function handleConfirm() {
    if (!quote) return;
    setActionError(null);
    setConfirming(true);
    try {
      await saveCosts();
      await confirmQuote(quote.id);
      const updated = await getQuoteById(quote.id);
      if (updated) setQuote(updated);
    } catch (e: any) {
      setActionError(e?.message ?? "Error al confirmar la cotización");
    } finally {
      setConfirming(false);
    }
  }

  function openFinalizeForm() {
    if (!quote) return;
    const qtyMap = new Map<string, { qty: number; name: string }>();
    for (const section of quote.sections) {
      for (const line of section.lines) {
        const prev = qtyMap.get(line.itemId);
        qtyMap.set(line.itemId, {
          qty: (prev?.qty ?? 0) + line.qty,
          name: line.nameSnapshot,
        });
      }
    }
    const entries = Array.from(qtyMap.entries()).map(([itemId, { qty, name }]) => {
      const isConsumable = items.find((i) => i.id === itemId)?.type === "consumible";
      return {
        itemId,
        name,
        usedQty: qty,
        returnedQty: isConsumable ? 0 : qty, // consumibles: no vuelven; retornables: por defecto vuelven todos
        isConsumable,
      };
    });
    setReturnEntries(entries);
    setActionError(null);
    setShowFinalizeForm(true);
  }

  async function handleFinalize() {
    if (!quote) return;
    setFinalizing(true);
    setActionError(null);
    try {
      const entries: FinalizeEntry[] = returnEntries.map((e) => ({
        itemId: e.itemId,
        usedQty: e.usedQty,
        returnedQty: e.returnedQty,
      }));
      await finalizeQuote(quote.id, entries);
      const updated = await getQuoteById(quote.id);
      if (updated) setQuote(updated);
      setShowFinalizeForm(false);
    } catch (e: any) {
      setActionError(e?.message ?? "Error al finalizar la cotización");
    } finally {
      setFinalizing(false);
    }
  }

  const isLocked = quote?.status === "confirmada" || quote?.status === "finalizada";

  const availableDistributions = distributions.filter(
    (d) => !quote?.sections.find((s) => s.distributionId === d.id)
  );

  const itemsSubtotal = quote ? calcItemsSubtotal(quote) : 0;
  const total = quote ? calcTotal({ ...quote, laborCost: Number(laborCost) || 0, discount: Number(discount) || 0 }) : 0;

  function formatDate(iso?: string) {
    if (!iso) return "—";
    const d = iso.includes("T") ? new Date(iso) : new Date(iso + "T00:00:00");
    return d.toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-stone-400 text-sm">
        Cargando cotización...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-stone-500 text-sm">Error al cargar la cotización</p>
        <button onClick={onBack} className="text-amber-500 text-sm hover:underline">Volver</button>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-stone-400 text-sm">Cotización no encontrada</p>
        <button onClick={onBack} className="text-amber-500 text-sm hover:underline">Volver</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 max-w-3xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
            </svg>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-stone-800">
                Cotización #{String(quote.quoteNumber).padStart(4, "0")}
              </h1>
              {saving && <span className="text-xs text-stone-400">Guardando...</span>}
            </div>
            <p className="text-sm text-stone-400 mt-0.5">Creada el {formatDate(quote.createdAt)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              const result = await downloadQuotePdf(quote);
              if (result.error) setActionError(result.error);
            }}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-stone-600 bg-white border border-stone-200 hover:bg-stone-50 rounded-lg transition-colors"
            title="Descargar PDF"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <polyline points="9 15 12 18 15 15" />
            </svg>
            PDF
          </button>
          {(quote.status === "borrador" || quote.status === "enviada") && (
            <button
              onClick={handleConfirm}
              disabled={confirming}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 rounded-lg transition-colors"
            >
              {confirming ? "Confirmando..." : "Confirmar evento"}
            </button>
          )}
          {quote.status === "confirmada" && (
            <button
              onClick={openFinalizeForm}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-violet-500 hover:bg-violet-600 rounded-lg transition-colors"
            >
              Finalizar evento
            </button>
          )}
          {quote.status === "finalizada" && (
            <span className="text-xs font-medium px-3 py-1.5 rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-200">
              Finalizada
            </span>
          )}
        </div>
      </div>

      {/* Error de acción */}
      {actionError && (
        <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-2.5 rounded-lg">
          <div className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {actionError}
          </div>
          <button onClick={() => setActionError(null)} className="text-red-400 hover:text-red-600 transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* Banner de cotización bloqueada */}
      {isLocked && (
        <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 text-stone-500 text-sm px-4 py-2.5 rounded-lg">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          {quote.status === "confirmada"
            ? "Evento confirmado — los items están reservados para la fecha del evento. Edición bloqueada."
            : "Evento finalizado."}
        </div>
      )}

      {/* Datos del cliente */}
      <div className="bg-white rounded-xl border border-stone-100 px-5 py-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-stone-700">Datos del cliente</h2>
          {!editingClient && !isLocked && (
            <button
              onClick={() => setEditingClient(true)}
              className="text-xs text-amber-500 hover:text-amber-600 transition-colors"
            >
              Editar
            </button>
          )}
        </div>

        {editingClient ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Nombre</label>
                <input
                  type="text"
                  maxLength={80}
                  value={clientForm.clientName}
                  onChange={(e) => setClientForm((f) => ({ ...f, clientName: e.target.value }))}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Contacto</label>
                <input
                  type="text"
                  maxLength={80}
                  value={clientForm.clientContact}
                  onChange={(e) => setClientForm((f) => ({ ...f, clientContact: e.target.value }))}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Fecha del evento</label>
              <input
                type="date"
                value={clientForm.eventDate}
                onChange={(e) => setClientForm((f) => ({ ...f, eventDate: e.target.value }))}
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Tipo de evento</label>
              <input
                type="text"
                maxLength={80}
                value={clientForm.eventType}
                onChange={(e) => setClientForm((f) => ({ ...f, eventType: e.target.value }))}
                placeholder="Ej: Boda, Quinceañero, Corporativo"
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Descripción</label>
              <textarea
                maxLength={300}
                rows={3}
                value={clientForm.description}
                onChange={(e) => setClientForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Detalles adicionales del evento..."
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition resize-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEditingClient(false)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={saveClientInfo}
                disabled={!clientForm.clientName.trim()}
                className="px-3 py-1.5 text-xs font-medium text-white bg-amber-400 hover:bg-amber-500 disabled:opacity-50 rounded-lg transition-colors"
              >
                Guardar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-stone-400 mb-0.5">Cliente</p>
                <p className="text-sm font-medium text-stone-800">{quote.clientName}</p>
              </div>
              <div>
                <p className="text-xs text-stone-400 mb-0.5">Contacto</p>
                <p className="text-sm text-stone-700">{quote.clientContact || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-stone-400 mb-0.5">Fecha del evento</p>
                <p className="text-sm text-stone-700">{formatDate(quote.eventDate)}</p>
              </div>
            </div>
            {(quote.eventType || quote.description) && (
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-stone-50">
                {quote.eventType && (
                  <div>
                    <p className="text-xs text-stone-400 mb-0.5">Tipo de evento</p>
                    <p className="text-sm text-stone-700">{quote.eventType}</p>
                  </div>
                )}
                {quote.description && (
                  <div className={quote.eventType ? "" : "col-span-2"}>
                    <p className="text-xs text-stone-400 mb-0.5">Descripción</p>
                    <p className="text-sm text-stone-700 whitespace-pre-wrap">{quote.description}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Secciones */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-700">Distribuciones</h2>
          {!isLocked && availableDistributions.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setShowDistPicker((v) => !v)}
                className="flex items-center gap-1.5 text-sm text-amber-500 hover:text-amber-600 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Agregar distribución
              </button>
              {showDistPicker && (
                <div className="absolute right-0 top-7 bg-white border border-stone-200 rounded-xl shadow-lg z-10 w-52 py-1.5 overflow-hidden">
                  {availableDistributions.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => addDistribution(d)}
                      className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {quote.sections.length === 0 ? (
          <div className="bg-white rounded-xl border border-stone-100 border-dashed flex flex-col items-center justify-center py-10 gap-2">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone-300">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
            </svg>
            <p className="text-stone-400 text-sm">No hay distribuciones agregadas</p>
            {availableDistributions.length > 0 && (
              <button
                onClick={() => setShowDistPicker(true)}
                className="text-amber-500 text-sm hover:underline"
              >
                Agregar la primera
              </button>
            )}
          </div>
        ) : (
          quote.sections.map((section) => (
            <SectionBlock
              key={section.distributionId}
              section={section}
              allItems={items}
              categories={categories}
              isLocked={isLocked}
              bookedQtys={bookedQtys}
              onUpdateLines={(lines) => updateSectionLines(section.distributionId, lines)}
              onRemoveSection={() => removeSection(section.distributionId)}
            />
          ))
        )}
      </div>

      {/* Totales */}
      <div className="bg-white rounded-xl border border-stone-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-stone-700 mb-4">Resumen</h2>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-stone-500">Subtotal items</span>
            <span className="font-medium text-stone-800">${itemsSubtotal.toLocaleString("es-MX")}</span>
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-stone-500">Mano de obra</span>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs">$</span>
              <input
                type="number"
                min={0}
                value={laborCost}
                onChange={(e) => setLaborCost(e.target.value)}
                onFocus={(e) => e.target.select()}
                onBlur={saveCosts}
                placeholder="0"
                disabled={isLocked}
                className="w-32 pl-6 pr-3 py-1.5 text-sm text-right border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition disabled:bg-stone-50 disabled:text-stone-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-stone-500">Descuento</span>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs">$</span>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                onFocus={(e) => e.target.select()}
                onBlur={saveCosts}
                placeholder="0"
                disabled={isLocked}
                className="w-32 pl-6 pr-3 py-1.5 text-sm text-right border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition disabled:bg-stone-50 disabled:text-stone-400"
              />
            </div>
          </div>

          <div className="border-t border-stone-100 pt-3 flex items-center justify-between">
            <span className="font-semibold text-stone-800">Total</span>
            <span className="text-lg font-bold text-stone-900">${total.toLocaleString("es-MX")}</span>
          </div>
        </div>
      </div>

      {/* Modal finalización */}
      {showFinalizeForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden">

            <div className="px-6 py-5 border-b border-stone-100">
              <h2 className="font-semibold text-stone-800">Finalizar evento</h2>
              <p className="text-xs text-stone-400 mt-1">
                Indica cuántos items retornables vuelven al almacén. Si vuelven menos de los usados, la diferencia se resta del inventario (dañados o perdidos).
              </p>
            </div>

            <div className="overflow-y-auto px-6 py-4 flex flex-col gap-3 max-h-96">
              {/* Retornables */}
              {returnEntries.filter((e) => !e.isConsumable).length === 0 ? (
                <p className="text-sm text-stone-400 text-center py-2">No hay items retornables en esta cotización.</p>
              ) : (
                returnEntries.filter((e) => !e.isConsumable).map((entry) => {
                  const idx = returnEntries.indexOf(entry);
                  const lost = entry.usedQty - entry.returnedQty;
                  return (
                    <div key={entry.itemId} className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-stone-800 truncate">{entry.name}</p>
                        <p className="text-xs text-stone-400">Usados: {entry.usedQty}</p>
                      </div>
                      <div className="flex flex-col items-end gap-0.5 shrink-0">
                        <label className="text-xs text-stone-400">Vuelven</label>
                        <input
                          type="number"
                          min={0}
                          max={entry.usedQty}
                          value={entry.returnedQty}
                          onChange={(e) => {
                            const val = Math.min(entry.usedQty, Math.max(0, Number(e.target.value) || 0));
                            setReturnEntries((prev) => prev.map((r, i) => i === idx ? { ...r, returnedQty: val } : r));
                          }}
                          className="w-20 text-center px-2 py-1.5 text-sm border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
                        />
                        {lost > 0 && (
                          <span className="text-xs text-red-500">−{lost} del inventario</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Consumibles */}
              {returnEntries.filter((e) => e.isConsumable).length > 0 && (
                <div className="mt-2 pt-3 border-t border-stone-100">
                  <p className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2">Consumibles (se descuentan del inventario)</p>
                  {returnEntries.filter((e) => e.isConsumable).map((entry) => (
                    <div key={entry.itemId} className="flex items-center justify-between text-sm py-1.5">
                      <span className="text-stone-500 truncate flex-1">{entry.name}</span>
                      <span className="text-red-400 text-xs shrink-0 ml-4">−{entry.usedQty} del inventario</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {actionError && (
              <div className="mx-6 mb-2 flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-sm px-3 py-2.5 rounded-lg">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {actionError}
              </div>
            )}

            <div className="px-6 py-4 border-t border-stone-100 flex gap-3">
              <button
                onClick={() => { setShowFinalizeForm(false); setActionError(null); }}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleFinalize}
                disabled={finalizing}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-violet-500 hover:bg-violet-600 disabled:opacity-50 rounded-lg transition-colors"
              >
                {finalizing ? "Finalizando..." : "Confirmar finalización"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}