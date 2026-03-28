import Database from "@tauri-apps/plugin-sql";

let _db: Database | null = null;

const DEFAULT_DISTRIBUTIONS = [
  { id: "recepcion", name: "Recepción" },
  { id: "principal", name: "Espacio principal" },
  { id: "dulces", name: "Espacio de dulces" },
  { id: "photobooth", name: "Photobooth" },
];

export async function getDb(): Promise<Database> {
  if (_db) return _db;
  _db = await Database.load("sqlite:inventory.db");
  await initSchema(_db);
  return _db;
}

async function initSchema(db: Database): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS categories (
      id   TEXT PRIMARY KEY,
      name TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS distributions (
      id   TEXT PRIMARY KEY,
      name TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS items (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      type        TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'disponible',
      stock       INTEGER NOT NULL DEFAULT 0,
      unit_price  REAL NOT NULL DEFAULT 0,
      notes       TEXT,
      category_id TEXT
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS quotes (
      id             TEXT PRIMARY KEY,
      quote_number   INTEGER NOT NULL UNIQUE,
      client_name    TEXT NOT NULL,
      client_contact TEXT,
      event_date     TEXT,
      event_type     TEXT,
      description    TEXT,
      status         TEXT NOT NULL DEFAULT 'borrador',
      labor_cost     REAL NOT NULL DEFAULT 0,
      discount       REAL NOT NULL DEFAULT 0,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS quote_sections (
      id                TEXT PRIMARY KEY,
      quote_id          TEXT NOT NULL,
      distribution_id   TEXT NOT NULL,
      distribution_name TEXT NOT NULL,
      sort_order        INTEGER NOT NULL DEFAULT 0
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS quote_lines (
      id                   TEXT PRIMARY KEY,
      section_id           TEXT NOT NULL,
      item_id              TEXT NOT NULL,
      name_snapshot        TEXT NOT NULL,
      unit_price_snapshot  REAL NOT NULL,
      qty                  INTEGER NOT NULL DEFAULT 1
    )
  `);

  // Migraciones: agregar columnas nuevas si no existen
  const quoteColumns = await db.select<{ name: string }[]>(`PRAGMA table_info(quotes)`);
  const colNames = quoteColumns.map((c) => c.name);
  if (!colNames.includes("event_type")) {
    await db.execute(`ALTER TABLE quotes ADD COLUMN event_type TEXT`);
  }
  if (!colNames.includes("description")) {
    await db.execute(`ALTER TABLE quotes ADD COLUMN description TEXT`);
  }

  // Valores iniciales
  await db.execute(`INSERT OR IGNORE INTO meta (key, value) VALUES ('quote_seq', '1')`);

  for (const d of DEFAULT_DISTRIBUTIONS) {
    await db.execute(
      `INSERT OR IGNORE INTO distributions (id, name) VALUES (?, ?)`,
      [d.id, d.name]
    );
  }
}
