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
  const availableItems = items.filter((i) => i.status === "disponible").length;
  const activeQuotes = quotes.filter((q) => q.status === "borrador" || q.status === "enviada");
  const confirmedEvents = quotes.filter((q) => q.status === "confirmada");
  const totalBilled = quotes
    .filter((q) => q.status === "finalizada")
    .reduce((sum, q) => sum + calcTotal(q), 0);

  // Próximos eventos — confirmados con fecha, ordenados ASC
  const upcomingEvents = confirmedEvents
    .filter((q) => q.eventDate)
    .sort((a, b) => (a.eventDate! > b.eventDate! ? 1 : -1));
  const confirmedNoDate = confirmedEvents.filter((q) => !q.eventDate);

  // Actividad reciente — últimas 5 cotizaciones por updatedAt
  const recentQuotes = [...quotes]
    .sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1))
    .slice(0, 5);

  function formatDate(iso?: string) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function daysUntil(iso: string) {
    const diff = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
    if (diff < 0) return "Vencido";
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
          <p className="text-2xl font-bold text-stone-800">{availableItems}</p>
          <p className="text-xs text-stone-400">disponibles de {items.length} items</p>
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
          <p className="text-xs text-stone-400">en curso o por realizar</p>
        </div>

        <div className="bg-white rounded-xl border border-stone-100 px-5 py-4 flex flex-col gap-1">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold">Total facturado</p>
          <p className="text-2xl font-bold text-stone-800">${totalBilled.toLocaleString("es-CO")}</p>
          <p className="text-xs text-stone-400">
            {quotes.filter((q) => q.status === "finalizada").length} eventos finalizados
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">

        {/* Próximos eventos */}
        <div className="bg-white rounded-xl border border-stone-100 flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-50">
            <h2 className="text-sm font-semibold text-stone-700">Próximos eventos</h2>
          </div>

          {confirmedEvents.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-stone-400 text-sm">
              No hay eventos confirmados
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-stone-50">
              {[...upcomingEvents, ...confirmedNoDate].map((q) => (
                <button
                  key={q.id}
                  onClick={() => onOpenQuote(q.id)}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-stone-50 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-800 truncate">{q.clientName}</p>
                    <p className="text-xs text-stone-400">
                      #{String(q.quoteNumber).padStart(4, "0")} · {formatDate(q.eventDate)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0 ml-3">
                    <span className="text-sm font-semibold text-stone-700">
                      ${calcTotal(q).toLocaleString("es-CO")}
                    </span>
                    {q.eventDate && (
                      <span className={`text-[10px] font-medium ${daysUntil(q.eventDate) === "Vencido" ? "text-red-400" : daysUntil(q.eventDate) === "Hoy" ? "text-amber-500" : "text-stone-400"}`}>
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
