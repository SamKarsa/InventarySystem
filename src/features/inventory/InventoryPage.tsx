import { useEffect, useMemo, useState } from "react";
import type { Item, ItemStatus, ItemType } from "../../models/item";
import { createItem, deleteItem, listItems } from "../../storage/itemsRepo";

const STATUS_LABEL: Record<ItemStatus, string> = {
  disponible: "Disponible",
  reparacion: "En reparación",
  perdido: "Perdido",
  danado: "Dañado",
};

const TYPE_LABEL: Record<ItemType, string> = {
  retornable: "Retornable",
  consumible: "Consumible",
};

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state (simple)
  const [name, setName] = useState("");
  const [type, setType] = useState<ItemType>("retornable");
  const [status, setStatus] = useState<ItemStatus>("disponible");
  const [stock, setStock] = useState<number>(0);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [notes, setNotes] = useState("");

  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const data = await listItems();
      setItems(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const canSave = useMemo(() => {
    return name.trim().length > 0 && stock >= 0 && unitPrice >= 0;
  }, [name, stock, unitPrice]);

  async function onCreate() {
    setError(null);
    if (!canSave) return;

    try {
      await createItem({
        name,
        type,
        status,
        stock,
        unitPrice,
        notes: notes.trim() ? notes : undefined,
      });

      // reset form
      setName("");
      setType("retornable");
      setStatus("disponible");
      setStock(0);
      setUnitPrice(0);
      setNotes("");

      await refresh();
    } catch (e: any) {
        console.error("CREATE ITEM ERROR:", e);

        // Algunos errores vienen como string o como objeto sin message
        const msg =
            e?.message ??
            (typeof e === "string" ? e : JSON.stringify(e, null, 2));

        setError(msg || "Error creando el item");
    }
  }

  async function onDelete(id: string) {
    const ok = confirm("¿Eliminar este item?");
    if (!ok) return;
    await deleteItem(id);
    await refresh();
  }

  return (
    <div style={{ padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <h2>Inventario</h2>

      <div style={{ display: "grid", gap: 8, maxWidth: 520, marginBottom: 16 }}>
        <label>
          Nombre
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: Silla Tiffany Blanca"
            style={{ width: "100%", padding: 8 }}
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label>
            Tipo
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ItemType)}
              style={{ width: "100%", padding: 8 }}
            >
              <option value="retornable">Retornable</option>
              <option value="consumible">Consumible</option>
            </select>
          </label>

          <label>
            Estado
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ItemStatus)}
              style={{ width: "100%", padding: 8 }}
            >
              <option value="disponible">Disponible</option>
              <option value="reparacion">En reparación</option>
              <option value="perdido">Perdido</option>
              <option value="danado">Dañado</option>
            </select>
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label>
            Stock
            <input
              type="number"
              value={stock}
              onChange={(e) => setStock(Number(e.target.value))}
              style={{ width: "100%", padding: 8 }}
              min={0}
            />
          </label>

          <label>
            Precio unitario
            <input
              type="number"
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value))}
              style={{ width: "100%", padding: 8 }}
              min={0}
            />
          </label>
        </div>

        <label>
          Notas (opcional)
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ width: "100%", padding: 8 }}
          />
        </label>

        <button
          onClick={onCreate}
          disabled={!canSave}
          style={{ padding: 10, cursor: canSave ? "pointer" : "not-allowed" }}
        >
          Agregar item
        </button>

        {error && <div style={{ color: "crimson" }}>{error}</div>}
      </div>

      <hr />

      {loading ? (
        <p>Cargando…</p>
      ) : items.length === 0 ? (
        <p>No hay items todavía.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}>
                Nombre
              </th>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}>
                Tipo
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: 8 }}>
                Stock
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: 8 }}>
                Precio
              </th>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}>
                Estado
              </th>
              <th style={{ borderBottom: "1px solid #ddd", padding: 8 }} />
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td style={{ padding: 8, borderBottom: "1px solid #f0f0f0" }}>{it.name}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #f0f0f0" }}>
                  {TYPE_LABEL[it.type]}
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #f0f0f0", textAlign: "right" }}>
                  {it.stock}
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #f0f0f0", textAlign: "right" }}>
                  {it.unitPrice.toLocaleString("es-CO")}
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #f0f0f0" }}>
                  {STATUS_LABEL[it.status]}
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #f0f0f0", textAlign: "right" }}>
                  <button onClick={() => onDelete(it.id)}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}