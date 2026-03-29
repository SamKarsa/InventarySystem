import { useEffect, useState } from "react";
import type { Item } from "../../models/item";
import type { Quote } from "../../models/quote";
import { listItems } from "../../storage/itemsRepo";
import { listQuotes } from "../../storage/quotesRepo";
import { calcTotal } from "../../models/quoteCalc";

const STATUS_STYLES = {
  borrador: { label: "Borrador", classes: "bg-stone-100 text-stone-600 ring-stone-200" },
  enviada: { label: "Enviada", classes: "bg-sky-50 text-sky-700 ring-sky-200" },
  confirmada: { label: "Confirmada", classes: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  finalizada: { label: "Finalizada", classes: "bg-violet-50 text-violet-700 ring-violet-200" },
};

const MXN = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

interface DashboardPageProps {
  onOpenQuote: (id: string) => void;
}

export default function DashboardPage({ onOpenQuote }: DashboardPageProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [itemsData, quotesData] = await Promise.all([listItems(), listQuotes()]);
        setItems(itemsData);
        setQuotes(quotesData);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Métricas
  const totalStock = items.reduce((sum, i) => sum + i.stock, 0);
  const lowStockItems = items.filter((i) => i.stock > 0 && i.stock <= 3);
  const outOfStockItems = items.filter((i) => i.stock === 0);

  const activeQuotes = quotes.filter((q) => q.status === "borrador" || q.status === "enviada");
  const confirmedEvents = quotes.filter((q) => q.status === "confirmada");
  const finalizedEvents = quotes.filter((q) => q.status === "finalizada");
  const totalBilled = finalizedEvents.reduce((sum, q) => sum + calcTotal(q), 0);

  // Próximos eventos — confirmados con fecha futura o hoy, ordenados ASC
  const upcomingEvents = confirmedEvents
    .filter((q) => q.eventDate)
    .sort((a, b) => (a.eventDate! > b.eventDate! ? 1 : -1));

  // Actividad reciente — últimas 5 cotizaciones por updatedAt
  const recentQuotes = [...quotes]
    .sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1))
    .slice(0, 5);

  function formatDate(iso?: string) {
    if (!iso) return "—";
    return new Date(iso + "T00:00:00").toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function daysUntil(iso: string) {
    const diff = Math.ceil((new Date(iso + "T00:00:00").getTime() - Date.now()) / 86400000);
    if (diff < 0) return "Pasado";
    if (diff === 0) return "Hoy";
    if (diff === 1) return "Mañana";
    return `En ${diff} días`;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-stone-400 text-sm">
        Cargando...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-stone-800">Dashboard</h1>
        <p className="text-sm text-stone-400 mt-0.5">Resumen general del negocio</p>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-stone-100 px-5 py-4 flex flex-col gap-1">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold">Inventario</p>
          <p className="text-2xl font-bold text-stone-800">{items.length}</p>
          <p className="text-xs text-stone-400">{totalStock} unidades en stock</p>
        </div>

        <div className="bg-white rounded-xl border border-stone-100 px-5 py-4 flex flex-col gap-1">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold">Cotizaciones activas</p>
          <p className="text-2xl font-bold text-stone-800">{activeQuotes.length}</p>
          <p className="text-xs text-stone-400">
            {activeQuotes.filter((q) => q.status === "borrador").length} borrador ·{" "}
            {activeQuotes.filter((q) => q.status === "enviada").length} enviadas
          </p>
        </div>

        <div className="bg-white rounded-xl border border-stone-100 px-5 py-4 flex flex-col gap-1">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold">Eventos confirmados</p>
          <p className="text-2xl font-bold text-emerald-600">{confirmedEvents.length}</p>
          <p className="text-xs text-stone-400">por realizar</p>
        </div>

        <div className="bg-white rounded-xl border border-stone-100 px-5 py-4 flex flex-col gap-1">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold">Total facturado</p>
          <p className="text-2xl font-bold text-stone-800">{MXN(totalBilled)}</p>
          <p className="text-xs text-stone-400">
            {finalizedEvents.length} {finalizedEvents.length === 1 ? "evento finalizado" : "eventos finalizados"}
          </p>
        </div>
      </div>

      {/* Alertas de stock bajo */}
      {(lowStockItems.length > 0 || outOfStockItems.length > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-500 shrink-0">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div className="text-sm text-amber-800">
            {outOfStockItems.length > 0 && (
              <span className="font-medium">{outOfStockItems.length} {outOfStockItems.length === 1 ? "item sin stock" : "items sin stock"}</span>
            )}
            {outOfStockItems.length > 0 && lowStockItems.length > 0 && " · "}
            {lowStockItems.length > 0 && (
              <span>{lowStockItems.length} con stock bajo (≤3)</span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">

        {/* Próximos eventos */}
        <div className="bg-white rounded-xl border border-stone-100 flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-50">
            <h2 className="text-sm font-semibold text-stone-700">Próximos eventos</h2>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-stone-400 text-sm">
              No hay eventos confirmados
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-stone-50">
              {upcomingEvents.map((q) => (
                <button
                  key={q.id}
                  onClick={() => onOpenQuote(q.id)}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-stone-50 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-800 truncate">{q.clientName}</p>
                    <p className="text-xs text-stone-400">
                      #{String(q.quoteNumber).padStart(4, "0")} · {formatDate(q.eventDate)}
                      {q.eventType && ` · ${q.eventType}`}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0 ml-3">
                    <span className="text-sm font-semibold text-stone-700">
                      {MXN(calcTotal(q))}
                    </span>
                    {q.eventDate && (
                      <span className={`text-[10px] font-medium ${daysUntil(q.eventDate) === "Pasado" ? "text-red-400" : daysUntil(q.eventDate) === "Hoy" ? "text-amber-500" : "text-stone-400"}`}>
                        {daysUntil(q.eventDate)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Actividad reciente */}
        <div className="bg-white rounded-xl border border-stone-100 flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-50">
            <h2 className="text-sm font-semibold text-stone-700">Actividad reciente</h2>
          </div>

          {recentQuotes.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-stone-400 text-sm">
              No hay cotizaciones todavía
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-stone-50">
              {recentQuotes.map((q) => (
                <button
                  key={q.id}
                  onClick={() => onOpenQuote(q.id)}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-stone-50 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-800 truncate">{q.clientName}</p>
                    <p className="text-xs text-stone-400">
                      #{String(q.quoteNumber).padStart(4, "0")} · {formatDate(q.updatedAt)}
                    </p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-md ring-1 ring-inset shrink-0 ml-3 ${STATUS_STYLES[q.status].classes}`}>
                    {STATUS_STYLES[q.status].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
