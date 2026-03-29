# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Frontend dev server only (no Tauri window)
npm run dev

# Full desktop app (Tauri + frontend)
npm run tauri dev

# Type-check + build frontend
npm run build

# Package desktop app
npm run tauri build
```

There are no test or lint scripts configured.

## Architecture

**Stack:** Tauri 2 + React 19 + TypeScript + Tailwind CSS 4 + Vite

App de escritorio para gestión de eventos — **Franco's Eventos & Decoración**. UI en español.

### Navigation

No hay React Router. La navegación se maneja con un `NavState` union type en `App.tsx` y un `renderPage()` switch. Los componentes reciben un callback `onNavigate` para navegar.

```typescript
type NavState = { page: NavPage } | { page: "quoteDetail"; quoteId: string }
```

### Data Persistence

Los datos se guardan en una **base de datos SQLite** ubicada en:
```
%APPDATA%\com.samue.inventory-app\inventory.db
```

El storage layer está en `src/storage/`:

- `db.ts` — inicializa la DB, crea tablas y ejecuta migraciones al arrancar (`getDb()`)
- `itemsRepo.ts` — CRUD de items
- `quotesRepo.ts` — CRUD de cotizaciones, confirmación y finalización
- `categoriesRepo.ts` — CRUD de categorías
- `distributionsRepo.ts` — CRUD de distribuciones

Plugins de Tauri usados: `tauri-plugin-sql`, `tauri-plugin-fs`, `tauri-plugin-dialog`, `tauri-plugin-opener`.

### Schema SQLite

Tablas: `meta`, `categories`, `distributions`, `items`, `quotes`, `quote_sections`, `quote_lines`.

Columnas destacadas de `quotes`: `quote_number`, `client_name`, `client_contact`, `event_date`, `event_type`, `description`, `status`, `labor_cost`, `discount`.

Migraciones: se ejecutan en `initSchema()` dentro de `db.ts` usando `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` para columnas nuevas.

### State Management

Sin librería de estado global. Cada página maneja sus datos con `useState` + `useEffect` (carga al montar). No hay caché ni estado compartido entre páginas.

### Data Models

Definidos en `src/models/`. Tipos clave:

- **Item:** `id`, `name`, `type` (`retornable|consumible`), `status` (`disponible|no_disponible`), `stock`, `unitPrice`, `categoryId?`
- **Quote:** `id`, `quoteNumber`, `clientName`, `clientContact?`, `eventDate?`, `eventType?`, `description?`, `status` (`borrador|enviada|confirmada|finalizada`), `sections: QuoteSection[]`, `laborCost`, `discount`
- **QuoteLine:** captura `nameSnapshot` y `unitPriceSnapshot` al crear (desnormalizado)
- **QuoteCalc** (`src/models/quoteCalc.ts`): `calcItemsSubtotal(quote)` y `calcTotal(quote)` = subtotal + laborCost − discount

### Lógica de stock (importante)

El stock **no se descuenta al confirmar**. En cambio:

- **Confirmar:** verifica disponibilidad por fecha — que el total reservado en otras cotizaciones confirmadas para el mismo `event_date` + la cantidad nueva no supere el stock total. Requiere que la cotización tenga `event_date`.
- **Finalizar:** abre un formulario donde el usuario indica cuántos items retornables vuelven. Si vuelven menos, la diferencia se resta del stock (dañados/perdidos). Los consumibles se descuentan siempre en su totalidad al finalizar.
- `getBookedQtysOnDate(eventDate, excludeQuoteId)` — retorna un `Map<itemId, qty>` con lo reservado por otras cotizaciones confirmadas ese día.

### PDF Export

`src/features/quotes/QuotePdf.tsx` — genera PDF con `@react-pdf/renderer`.

- Logo: `src/assets/Logo.jpeg`
- Muestra datos del cliente y totales por distribución (no detalle de items)
- Precios en pesos mexicanos (MXN)
- Botón PDF visible siempre en `QuoteDetailPage`, al lado del estado
- Al hacer clic abre diálogo del sistema para elegir dónde guardar (`tauri-plugin-dialog` + `tauri-plugin-fs`)

### Localización

- Locale: `es-MX` en toda la app (fechas y precios)
- Moneda: pesos mexicanos (MXN) usando `toLocaleString("es-MX", { style: "currency", currency: "MXN" })`
- Tamaño de ventana: 1100x750 (configurado en `tauri.conf.json`)

### UI Patterns

- Slide-over panels (drawer lado derecho) para formularios de creación/edición
- Acciones por fila reveladas al hover (editar/eliminar)
- `useMemo` para listas filtradas/ordenadas
- Esquema de colores Tailwind amber para estados activos/seleccionados
- Filtro de texto + selector de estado en la lista de cotizaciones (busca por #, cliente o tipo de evento)
- Filtro de texto + categoría en la página de inventario
- Dashboard con métricas: items totales, cotizaciones activas, eventos confirmados, total facturado; alerta de stock bajo (≤3); próximos eventos con tipo de evento y días restantes
