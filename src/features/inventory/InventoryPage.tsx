import { useEffect, useMemo, useState } from "react";
import type { Item, ItemStatus, ItemType } from "../../models/item";
import type { Category } from "../../models/category";
import { createItem, deleteItem, listItems, updateItem } from "../../storage/itemsRepo";
import { listCategories, createCategory, deleteCategory } from "../../storage/categoriesRepo";

const STATUS_STYLES: Record<ItemStatus, { label: string; classes: string }> = {
  disponible: { label: "Disponible", classes: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  reparacion: { label: "En reparación", classes: "bg-amber-50 text-amber-700 ring-amber-200" },
  perdido: { label: "Perdido", classes: "bg-red-50 text-red-600 ring-red-200" },
  danado: { label: "Dañado", classes: "bg-orange-50 text-orange-700 ring-orange-200" },
};

const TYPE_STYLES: Record<ItemType, { label: string; classes: string }> = {
  retornable: { label: "Retornable", classes: "bg-sky-50 text-sky-700 ring-sky-200" },
  consumible: { label: "Consumible", classes: "bg-purple-50 text-purple-700 ring-purple-200" },
};

const EMPTY_FORM = {
  name: "",
  type: "retornable" as ItemType,
  status: "disponible" as ItemStatus,
  stock: "",
  unitPrice: "",
  notes: "",
  categoryId: "",
};

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");

  // Slide-over
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Category manager
  const [showCatManager, setShowCatManager] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [catSaving, setCatSaving] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const [itemsData, catsData] = await Promise.all([listItems(), listCategories()]);
      setItems(itemsData);
      setCategories(catsData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const filtered = useMemo(() => {
    let result = items;
    if (filterCategory) result = result.filter((i) => i.categoryId === filterCategory);
    const q = search.toLowerCase().trim();
    if (q) result = result.filter((i) =>
      i.name.toLowerCase().includes(q) ||
      i.type.includes(q) ||
      i.status.includes(q)
    );
    return result;
  }, [items, search, filterCategory]);

  function openCreate() {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setError(null);
    setPanelOpen(true);
  }

  function openEdit(item: Item) {
    setEditingItem(item);
    setForm({
      name: item.name,
      type: item.type,
      status: item.status,
      stock: String(item.stock),
      unitPrice: String(item.unitPrice),
      notes: item.notes ?? "",
      categoryId: item.categoryId ?? "",
    });
    setError(null);
    setPanelOpen(true);
  }

  function closePanel() {
    setPanelOpen(false);
    setEditingItem(null);
    setError(null);
  }

  const canSave =
    form.name.trim().length > 0 &&
    form.name.trim().length <= 60 &&
    form.stock !== "" && Number(form.stock) >= 0 && Number(form.stock) <= 99999 &&
    form.unitPrice !== "" && Number(form.unitPrice) >= 0 && Number(form.unitPrice) <= 999999999;

  async function onSave() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name,
        type: form.type,
        status: form.status,
        stock: Number(form.stock),
        unitPrice: Number(form.unitPrice),
        notes: form.notes.trim() || undefined,
        categoryId: form.categoryId || undefined,
      };
      if (editingItem) {
        await updateItem({ ...editingItem, ...payload });
      } else {
        await createItem(payload);
      }
      closePanel();
      await refresh();
    } catch (e: any) {
      setError(e?.message ?? "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (!confirm(`¿Eliminar "${item.name}"?`)) return;
    try {
      await deleteItem(id);
    } catch (e: any) {
      setError(e?.message ?? "Error al eliminar el item");
    } finally {
      await refresh();
    }
  }

  async function onCreateCategory() {
    if (!newCatName.trim()) return;
    setCatSaving(true);
    try {
      await createCategory(newCatName.trim());
      setNewCatName("");
      await refresh();
    } finally {
      setCatSaving(false);
    }
  }

  async function onDeleteCategory(id: string) {
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    if (!confirm(`¿Eliminar la categoría "${cat.name}"? Los items asociados quedarán sin categoría.`)) return;
    try {
      await deleteCategory(id);
    } catch (e: any) {
      setError(e?.message ?? "Error al eliminar la categoría");
    } finally {
      await refresh();
    }
  }

  const getCategoryName = (id?: string) =>
    id ? (categories.find((c) => c.id === id)?.name ?? "") : "";

  return (
    <div className="flex flex-col gap-5 h-full">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-stone-800">Inventario</h1>
          <p className="text-sm text-stone-400 mt-0.5">
            {items.length} {items.length === 1 ? "item registrado" : "items registrados"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCatManager(true)}
            className="flex items-center gap-2 text-sm font-medium text-stone-600 bg-white border border-stone-200 hover:bg-stone-50 px-3 py-2 rounded-lg transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
            Categorías
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-amber-400 hover:bg-amber-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Agregar item
          </button>
        </div>
      </div>

      {/* Error de operación (delete, etc.) */}
      {!panelOpen && !showCatManager && error && (
        <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-2.5 rounded-lg">
          <div className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {error}
          </div>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Buscar items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-stone-200 rounded-lg text-stone-700 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
          />
        </div>
        {categories.length > 0 && (
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="py-2 px-3 text-sm bg-white border border-stone-200 rounded-lg text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
          >
            <option value="">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-stone-100 overflow-y-auto flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-48 text-stone-400 text-sm">Cargando...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-2">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone-300">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            </svg>
            <p className="text-stone-400 text-sm">
              {search || filterCategory ? "No se encontraron resultados" : "No hay items todavía"}
            </p>
            {!search && !filterCategory && (
              <button onClick={openCreate} className="text-amber-500 text-sm hover:underline">
                Agregar el primero
              </button>
            )}
          </div>
        ) : (
          <table className="w-full text-sm table-fixed">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50">
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-5 py-3">Nombre</th>
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3">Categoría</th>
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3">Tipo</th>
                <th className="text-left text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3">Estado</th>
                <th className="text-right text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3">Stock</th>
                <th className="text-right text-xs font-semibold text-stone-400 uppercase tracking-wide px-4 py-3">Precio unit.</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-50">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-stone-50 transition-colors group">
                  <td className="px-5 py-3.5 max-w-[180px]">
                    <div className="font-medium text-stone-800 truncate" title={item.name}>
                      {item.name}
                    </div>
                    {item.notes && (
                      <div className="text-xs text-stone-400 mt-0.5 truncate" title={item.notes}>
                        {item.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 max-w-[120px]">
                    <span className="text-stone-500 text-xs truncate block">
                      {getCategoryName(item.categoryId) || <span className="text-stone-300">—</span>}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ring-1 ring-inset ${TYPE_STYLES[item.type].classes}`}>
                      {TYPE_STYLES[item.type].label}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[item.status].classes}`}>
                      {STATUS_STYLES[item.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium text-stone-700">{item.stock}</td>
                  <td className="px-4 py-3.5 text-right font-medium text-stone-700 max-w-[120px] truncate">
                    ${item.unitPrice.toLocaleString("es-CO")}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(item)} className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors" title="Editar">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button onClick={() => onDelete(item.id)} className="p-1.5 rounded-md text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors" title="Eliminar">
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
      {(panelOpen || showCatManager) && (
        <div
          className="fixed inset-0 bg-black/20 z-40"
          onClick={() => { closePanel(); setShowCatManager(false); }}
        />
      )}

      {/* Item slide-over */}
      <div className={`fixed top-0 right-0 h-full w-96 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${panelOpen ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
          <h2 className="font-semibold text-stone-800">{editingItem ? "Editar item" : "Nuevo item"}</h2>
          <button onClick={closePanel} className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Nombre</label>
            <input
              type="text"
              maxLength={60}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ej: Silla Tiffany Blanca"
              className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Categoría <span className="text-stone-300 normal-case font-normal">(opcional)</span>
            </label>
            {categories.length === 0 ? (
              <p className="text-xs text-stone-400">
                No hay categorías.{" "}
                <button onClick={() => { closePanel(); setShowCatManager(true); }} className="text-amber-500 hover:underline">
                  Crear una
                </button>
              </p>
            ) : (
              <select
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition bg-white"
              >
                <option value="">Sin categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Tipo</label>
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as ItemType }))}
                className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition bg-white"
              >
                <option value="retornable">Retornable</option>
                <option value="consumible">Consumible</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Estado</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as ItemStatus }))}
                className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition bg-white"
              >
                <option value="disponible">Disponible</option>
                <option value="reparacion">En reparación</option>
                <option value="perdido">Perdido</option>
                <option value="danado">Dañado</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Stock</label>
              <input
                type="number"
                min={0}
                value={form.stock}
                onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                onFocus={(e) => e.target.select()}
                placeholder="0"
                className="px-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Precio unit.</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">$</span>
                <input
                  type="number"
                  min={0}
                  value={form.unitPrice}
                  onChange={(e) => setForm((f) => ({ ...f, unitPrice: e.target.value }))}
                  onFocus={(e) => e.target.select()}
                  placeholder="0"
                  className="w-full pl-7 pr-3 py-2.5 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Notas <span className="text-stone-300 normal-case font-normal">(opcional)</span>
            </label>
            <textarea
              maxLength={300}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Descripción, observaciones..."
              rows={3}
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
        </div>

        <div className="px-6 py-4 border-t border-stone-100 flex gap-3">
          <button onClick={closePanel} className="flex-1 px-4 py-2.5 text-sm font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors">
            Cancelar
          </button>
          <button
            onClick={onSave}
            disabled={!canSave || saving}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-amber-400 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            {saving ? "Guardando..." : editingItem ? "Guardar cambios" : "Agregar item"}
          </button>
        </div>
      </div>

      {/* Category manager slide-over */}
      <div className={`fixed top-0 right-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${showCatManager ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
          <h2 className="font-semibold text-stone-800">Categorías</h2>
          <button onClick={() => setShowCatManager(false)} className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors">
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
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onCreateCategory()}
                placeholder="Nueva categoría..."
                className="flex-1 px-3 py-2 text-sm border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-transparent transition"
              />
              <button
                onClick={onCreateCategory}
                disabled={!newCatName.trim() || catSaving}
                className="px-3 py-2 bg-amber-400 hover:bg-amber-500 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>
            </div>
            <span className={`text-xs text-right ${newCatName.length >= 28 ? "text-amber-500" : "text-stone-300"}`}>
              {newCatName.length}/30
            </span>
          </div>

          {categories.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-6">No hay categorías todavía</p>
          ) : (
            <div className="flex flex-col gap-1">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between px-3 py-2.5 bg-stone-50 rounded-lg group">
                  <span className="text-sm text-stone-700">{cat.name}</span>
                  <button
                    onClick={() => onDeleteCategory(cat.id)}
                    className="p-1 rounded text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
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