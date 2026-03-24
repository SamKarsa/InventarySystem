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

This is a desktop inventory/quoting app for event management ("EventPro"), with a Spanish-language UI.

### Navigation

There is no React Router. Navigation is handled by a `NavState` union type in `App.tsx` and a `renderPage()` switch. To navigate between pages, components receive an `onNavigate` callback prop.

```typescript
type NavState = { page: NavPage } | { page: "quoteDetail"; quoteId: string }
```

### Data Persistence

All data lives in a **single JSON file** at the platform's app data directory (e.g. `%APPDATA%\inventory-app\app-data.json` on Windows). The storage layer is in `src/storage/`:

- `jsonDb.ts` — core engine: `readDb()`, `writeDb()`, `updateDb(mutator)`, `ensureDb()`
- `paths.ts` — resolves the file path via Tauri's `appDataDir()`
- `itemsRepo.ts`, `quotesRepo.ts`, `categoriesRepo.ts`, `distributionsRepo.ts` — one file per entity, each using `updateDb`

The DB schema is a single object with `{ meta, items, quotes, categories, distributions }`. All mutations follow a read → mutate → write pattern via `updateDb`.

### State Management

No global state library. Each page component owns its data via `useState` + `useEffect` (loads on mount). There is no caching or shared state between pages — data is re-fetched from the JSON file on each navigation.

### Data Models

Defined in `src/models/`. Key types:

- **Item:** `id`, `name`, `type` (`retornable|consumible`), `status` (`disponible|reparacion|perdido|danado`), `stock`, `unitPrice`, `categoryId?`
- **Quote:** `id`, `quoteNumber` (auto-seq from `meta.quoteSeq`), `clientName`, `status` (`borrador|enviada|confirmada`), `sections: QuoteSection[]`, `laborCost`, `discount`
- **QuoteLine:** captures `nameSnapshot` and `unitPriceSnapshot` at time of creation (denormalized — does not update if item price changes)
- **QuoteCalc** (`src/models/quoteCalc.ts`): `calcItemsSubtotal(quote)` and `calcTotal(quote)` = subtotal + laborCost − discount

### UI Patterns

- Slide-over panels (absolute-positioned right-side drawer) for create/edit forms
- Row-level hover actions (edit/delete buttons revealed on hover)
- `useMemo` for filtered/sorted lists derived from state
- Tailwind amber color scheme for active/selected states
