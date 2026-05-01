import * as SQLite from 'expo-sqlite';

const DB_NAME = 'aboneliktakip.db';
const SCHEMA_VERSION = 2;

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await migrate(db);
  dbInstance = db;
  return db;
}

async function getUserVersion(db: SQLite.SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

async function setUserVersion(db: SQLite.SQLiteDatabase, v: number) {
  await db.execAsync(`PRAGMA user_version = ${v}`);
}

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  let version = await getUserVersion(db);

  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        catalog_id      TEXT,
        name            TEXT NOT NULL,
        icon_slug       TEXT,
        icon_color      TEXT,
        custom_logo_uri TEXT,
        amount          REAL NOT NULL,
        currency        TEXT NOT NULL CHECK (currency IN ('TRY','USD','EUR')),
        billing_cycle   TEXT NOT NULL CHECK (billing_cycle IN ('monthly','yearly','weekly')),
        billing_day     INTEGER NOT NULL,
        start_date      TEXT NOT NULL,
        end_date        TEXT,
        account         TEXT,
        notes           TEXT,
        created_at      TEXT NOT NULL,
        updated_at      TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pauses (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        subscription_id INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        start_date      TEXT NOT NULL,
        end_date        TEXT
      );

      CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_pauses_sub ON pauses(subscription_id);
      CREATE INDEX IF NOT EXISTS idx_subs_active ON subscriptions(end_date);
    `);
    await setUserVersion(db, 1);
    version = 1;
  }

  if (version < 2) {
    // is_trial, trial_end_date kolonları + price_history tablosu
    await addColumnIfMissing(db, 'subscriptions', 'is_trial', 'INTEGER NOT NULL DEFAULT 0');
    await addColumnIfMissing(db, 'subscriptions', 'trial_end_date', 'TEXT');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS price_history (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        subscription_id INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        amount          REAL NOT NULL,
        currency        TEXT NOT NULL,
        effective_from  TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_price_history_sub ON price_history(subscription_id, effective_from);
    `);
    // Mevcut aboneliklere bir başlangıç fiyat geçmişi seed et
    await db.execAsync(`
      INSERT INTO price_history (subscription_id, amount, currency, effective_from)
      SELECT s.id, s.amount, s.currency, s.start_date
      FROM subscriptions s
      WHERE NOT EXISTS (
        SELECT 1 FROM price_history p WHERE p.subscription_id = s.id
      );
    `);
    await setUserVersion(db, 2);
    version = 2;
  }
}

async function addColumnIfMissing(
  db: SQLite.SQLiteDatabase,
  table: string,
  column: string,
  decl: string,
) {
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (cols.some((c) => c.name === column)) return;
  await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
}

export async function resetDb(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM price_history;
    DELETE FROM pauses;
    DELETE FROM subscriptions;
    DELETE FROM settings;
  `);
}
