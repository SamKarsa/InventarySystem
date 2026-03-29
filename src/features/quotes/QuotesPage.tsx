import { useEffect, useState, useMemo } from "react";
import type { Quote, QuoteStatus } from "../../models/quote";
import type { Distribution } from "../../models/distribution";
import { listQuotes, createQuote, deleteQuote, updateQuoteStatus } from "../../storage/quotesRepo";
import { listDistributions, createDistribution, deleteDistribution } from "../../storage/distributionsRepo";
import { calcTotal } from "../../models/quoteCalc";
import { ask } from "@tauri-apps/plugin-dialog";

const STATUS_STYLES: Record<QuoteStatus, { label: string; classes: string }> = {
  borrador: { label: "Borrador", classes: "bg-stone-100 text-stone-600 ring-stone-200" },
  enviada: { label: "Enviada", classes: "bg-sky-50 text-sky-700 ring-sky-200" },
  confirmada: { label: "Confirmada", classes: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  finalizada: { label: "Finalizada", classes: "bg-violet-50 text-violet-700 ring-violet-200" },
};

const EDITABLE_STATUSES: QuoteStatus[] = ["borrador", "enviada"];

interface QuotesPageProps {
  onOpenQuote: (id: string) => void;
}

const EMPTY_FORM = {
  clientName: "",
  clientContact: "",
  eventDate: "",
  eventType: "",
  description: "",
};

export default function QuotesPage({ onOpenQuote }: QuotesPageProps) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);

  // Panel nueva cotización
  const [panelOpen, setPanelOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opError, setOpError] = useState<string | null>(null);

  // Vista historial
  const [showHistory, setShowHistory] = useState(false);

  // Filtros
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<QuoteStatus | "">("");

  // Gestor de distribuciones
  const [distributions, setDistributions] = useState<Distribution[]>([]);
  const [showDistManager, setShowDistManager] = useState(false);
  const [newDistName, setNewDistName] = useState("");
  const [distSaving, setDistSaving] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const [quotesData, distsData] = await Promise.all([listQuotes(), listDistributions()]);
      setQuotes(quotesData);
      setDistributions(distsData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const activeQuotes = quotes.filter((q) => q.status !== "finalizada");
  const archivedQuotes = quotes.filter((q) => q.status === "finalizada");

  const visibleQuotes = useMemo(() => {
    const base = showHistory ? archivedQuotes : activeQuotes;
    const q = search.toLowerCase().trim();
    return base.filter((quote) => {
      if (filterStatus && quote.status !== filterStatus) return false;
      if (!q) return true;
      return (
        String(quote.quoteNumber).includes(q) ||
        quote.clientName.toLowerCase().includes(q) ||
        (quote.eventType?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [quotes, showHistory, search, filterStatus]);

  function openPanel() {
    setForm(EMPTY_FORM);
    setError(null);
    setPanelOpen(true);
  }

  function closePanel() {
    setPanelOpen(false);
    setError(null);
  }

  const canSave = form.clientName.trim().length > 0 && form.eventDate.length > 0;

  async function onCreate() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const quote = await createQuote({
        clientName: form.clientName,
        clientContact: form.clientContact || undefined,
        eventDate: form.eventDate || undefined,
        eventType: form.eventType || undefined,
        description: form.description || undefined,
      });
      closePanel();
      await refresh();
      // Abrir directo al detalle
      onOpenQuote(quote.id);
    } catch (e: any) {
      setError(e?.message ?? "Error al crear la cotización");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id: string, quoteNumber: number) {
    const yes = await ask(`¿Eliminar la cotización #${quoteNumber}?`, { title: "Confirmar", kind: "warning" });
    if (!yes) return;
    setOpError(null);
    try {
      await deleteQuote(id);
    } catch (e: any) {
      setOpError(e?.message ?? "Error al eliminar la cotización");
    } finally {
      await refresh();
    }
  }

  async function onStatusChange(id: string, status: QuoteStatus) {
    setOpError(null);
    try {
      await updateQuoteStatus(id, status);
    } catch (e: any) {
      setOpError(e?.message ?? "Error al actualizar el estado");
    } finally {
      await refresh();
    }
  }

  async function onCreateDistribution() {
    if (!newDistName.trim()) return;
    setDistSaving(true);
    try {
      await createDistribution(newDistName.trim());
      setNewDistName("");
      await refresh();
    } finally {
      setDistSaving(false);
    }
  }

  async function onDeleteDistribution(id: string) {
    const dist = distributions.find((d) => d.id === id);
    if (!dist) return;
    const yes = await ask(`¿Eliminar la distribución "${dist.name}"?`, { title: "Confirmar", kind: "warning" });
    if (!yes) return;
    setOpError(null);
    try {
      await deleteDistribution(id);
      await refresh();
    } catch (e: any) {
      setOpError(e?.message ?? "Error al eliminar la distribución");
    }
  }

  function formatDate(iso?: string) {
    if (!iso) return "—";
    const d = iso.includes("T") ? new Date(iso) : new Date(iso + "T00:00:00");
    return d.toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <div className="flex flex-col gap-5 h-full">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-stone-800">
            {showHistory ? "Historial" : "Cotizaciones"}
          </h1>
          <p className="text-sm text-stone-400 mt-0.5">
            {showHistory
              ? `${archivedQuotes.length} ${archivedQuotes.length === 1 ? "evento finalizado" : "eventos finalizados"}`
              : `${activeQuotes.length} ${activeQuotes.length === 1 ? "cotización activa" : "cotizaciones activas"}`
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className={`flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg border transition-colors ${showHistory ? "bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100" : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
            Historial
            {archivedQuotes.length > 0 && (
              <span className="text-xs bg-violet-100 text-violet-600 px-1.5 py-0.5 rounded-full">{archivedQuotes.length}</span>
            )}
          </button>
          {!showHistory && (
            <>
              <button
                onClick={() => setShowDistManager(true)}
                className="flex items-center gap-2 text-sm font-medium text-stone-600 bg-white border border-stone-200 hover:bg-stone-50 px-3 py-2 rounded-lg transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                </svg>
                Distribuciones
              </button>
              <button
                onClick={openPanel}
                className="flex items-center gap-2 bg-amber-400 hover:bg-amber-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Nueva cotización
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filtros */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por #, cliente o tipo de evento..."
            className="w-full pl-8 pr-4 py-2 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 bg-white focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
          />
        </div>
        {!showHistory && (
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as QuoteStatus | "")}
            className="py-2 px-3 text-sm bg-white border border-stone-200 rounded-lg text-stone-600 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
          >
            <option value="">Todos los estados</option>
            <option value="borrador">Borrador</option>
            <option value="enviada">Enviada</option>
            <option value="confirmada">Confirmada</option>
          </select>
        )}
      </div>

      {/* Error de operación */}
      {opError && (
        <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-2.5 rounded-lg">
          <div className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {opError}
          </div>
          <button onClick={() => setOpError(null)} className="text-red-400 hover:text-red-600 transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-stone-100 overflow-y-auto flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-48 text-stone-400 text-sm">Cargando...</div>
        ) : visibleQuotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-2">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone-300">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            {showHistory ? (
              <p className="text-stone-400 text-sm">No hay eventos finalizados todavía</p>
            ) : (
              <>
                <p className="text-stone-400 text-sm">No hay cotizaciones activas</p>
                <button onClick={openPanel} className="text-amber-500 text-sm hover:underline">
                  Crear la primera
                </button>
              </>
            )}
          </div>
        ) : (
          <table className="w-full text-sm table-fixed">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50">
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-5 py-3 w-24">#</th>
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3">Cliente</th>
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3 w-36">Estado</th>
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3 w-36">Creada</th>
                <th className="text-right text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3 w-36">Total</th>
                <th className="px-4 py-3 w-24" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-50">
              {visibleQuotes.map((q) => (
                <tr
                  key={q.id}
                  className="hover:bg-stone-50 transition-colors group cursor-pointer"
                  onClick={() => onOpenQuote(q.id)}
                >
                  <td className="px-5 py-3.5">
                    <span className="font-mono font-semibold text-stone-500 text-xs">
                      #{String(q.quoteNumber).padStart(4, "0")}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 max-w-[200px]">
                    <div className="font-medium text-stone-800 truncate">{q.clientName}</div>
                    {q.clientContact && (
                      <div className="text-xs text-stone-400 truncate">{q.clientContact}</div>
                    )}
                  </td>
                  <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                    {EDITABLE_STATUSES.includes(q.status) ? (
                      <select
                        value={q.status}
                        onChange={(e) => onStatusChange(q.id, e.target.value as QuoteStatus)}
                        className={`text-xs font-medium px-2 py-1 rounded-md ring-1 ring-inset border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-300 ${STATUS_STYLES[q.status].classes}`}
                      >
                        {EDITABLE_STATUSES.map((s) => (
                          <option key={s} value={s}>{STATUS_STYLES[s].label}</option>
                        ))}
                      </select>
                    ) : (
                      <span className={`text-xs font-medium px-2 py-1 rounded-md ring-1 ring-inset ${STATUS_STYLES[q.status].classes}`}>
                        {STATUS_STYLES[q.status].label}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-stone-500 text-xs">{formatDate(q.createdAt)}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-stone-800">
                    ${calcTotal(q).toLocaleString("es-MX")}
                  </td>
                  <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => onOpenQuote(q.id)}
                        className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                        title="Abrir"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                      </button>
                      <button
                        onClick={() => onDelete(q.id, q.quoteNumber)}
                        className="p-1.5 rounded-md text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Eliminar"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Backdrop */}
      {(panelOpen || showDistManager) && (
        <div
          className="fixed inset-0 bg-black/20 z-40"
          onClick={() => { closePanel(); setShowDistManager(false); }}
        />
      )}

      {/* Slide-over nueva cotización */}
      <div className={`fixed top-0 right-0 h-full w-96 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${panelOpen ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
          <h2 className="font-semibold text-stone-800">Nueva cotización</h2>
          <button onClick={closePanel} className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Nombre del cliente <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={form.clientName}
              onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))}
              placeholder="Ej: María García"
              className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Contacto <span className="text-stone-300 normal-case font-normal">(opcional)</span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={form.clientContact}
              onChange={(e) => setForm((f) => ({ ...f, clientContact: e.target.value }))}
              placeholder="Ej: 300 123 4567"
              className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Fecha del evento <span className="text-red-400">*</span>
            </label>
            <input
              type="date"
              value={form.eventDate}
              onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
              className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Tipo de evento <span className="text-stone-300 normal-case font-normal">(opcional)</span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={form.eventType}
              onChange={(e) => setForm((f) => ({ ...f, eventType: e.target.value }))}
              placeholder="Ej: Boda, Quinceañero, Corporativo"
              className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Descripción <span className="text-stone-300 normal-case font-normal">(opcional)</span>
            </label>
            <textarea
              maxLength={300}
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Detalles adicionales del evento..."
              className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition resize-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-sm px-3 py-2.5 rounded-lg">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </div>
          )}

          <p className="text-xs text-stone-400">
            Al crear la cotización se abrirá directamente para que puedas agregar los items.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-stone-100 flex gap-3">
          <button onClick={closePanel} className="flex-1 px-4 py-2.5 text-sm font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors">
            Cancelar
          </button>
          <button
            onClick={onCreate}
            disabled={!canSave || saving}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-amber-400 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            {saving ? "Creando..." : "Crear y abrir"}
          </button>
        </div>
      </div>
      {/* Slide-over distribuciones */}
      <div className={`fixed top-0 right-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${showDistManager ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
          <h2 className="font-semibold text-stone-800">Distribuciones</h2>
          <button onClick={() => setShowDistManager(false)} className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={30}
                value={newDistName}
                onChange={(e) => setNewDistName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onCreateDistribution()}
                placeholder="Nueva distribución..."
                className="flex-1 px-3 py-2 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
              />
              <button
                onClick={onCreateDistribution}
                disabled={!newDistName.trim() || distSaving}
                className="px-3 py-2 bg-amber-400 hover:bg-amber-500 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>
            </div>
            <span className={`text-xs text-right ${newDistName.length >= 28 ? "text-amber-500" : "text-stone-300"}`}>
              {newDistName.length}/30
            </span>
          </div>

          <p className="text-xs text-stone-400">
            Las distribuciones representan los espacios del evento (ej: Recepción, Salón principal).
          </p>

          {distributions.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-6">No hay distribuciones todavía</p>
          ) : (
            <div className="flex flex-col gap-1">
              {distributions.map((dist) => (
                <div key={dist.id} className="flex items-center justify-between px-3 py-2.5 bg-stone-50 rounded-lg group">
                  <div className="flex items-center gap-2">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-400 shrink-0">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                    </svg>
                    <span className="text-sm text-stone-700">{dist.name}</span>
                  </div>
                  <button
                    onClick={() => onDeleteDistribution(dist.id)}
                    className="p-1 rounded text-stone-300 hover:text-red-500 hover:bg-red-50 transition-all"
                    title="Eliminar"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6M14 11v6" />
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}