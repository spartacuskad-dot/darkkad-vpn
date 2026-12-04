// Base de données — Vercel Postgres (optionnel).
// Choix expliqué dans README.md : Vercel Postgres, gratuit au début,
// est la base la plus simple à ajouter sur Vercel (Storage > Postgres).
// Si POSTGRES_URL n'est pas défini, TOUTES les fonctions ci-dessous
// renvoient simplement "non disponible" et l'appli continue en mode
// local : les comptes, les espaces et les messages du Canal sont
// alors sauvegardés dans le navigateur (localStorage), sur un seul
// appareil. Les rappels d'expiration par cron ont besoin de la base.
//
// Correctif connexion Prisma Postgres : la chaîne POSTGRES_URL fournie
// par Prisma est une connexion DIRECTE. Le client `sql` par défaut de
// @vercel/postgres refuse les connexions directes
// ("invalid_connection_string: This connection string is meant to be
// used with a direct connection... try createClient() instead").
// On utilise donc createClient() avec cette chaîne directe, comme
// l'erreur elle-même le suggère. La chaîne poolée
// (DATABASE_URL_POOLED) est utilisée en priorité quand elle existe.
import { createClient } from "@vercel/postgres";

// Chaînes Prisma Postgres (vérifié par /api/db-diag) : toutes en
// postgres://, hôte db.prisma.io:5432, et DATABASE_URL_POOLED en
// pooled.db.prisma.io:5432. On préfère la chaîne poolée, faite
// pour les fonctions serverless.
const connectionString =
  process.env.DATABASE_URL_POOLED ||
  process.env.POSTGRES_URL ||
  "";

export const hasDb = Boolean(connectionString);

// Client créé paresseusement, à la première requête seulement :
// rien n'est créé à l'import du module, donc le build Vercel
// (qui importe les routes pour les analyser) ne touche jamais
// à la base et ne peut pas rester bloqué dessus.
// createClient() ne se connecte PAS tout seul : sans un
// await client.connect(), les requêtes restent en attente
// indéfiniment — c'était la cause du blocage de la base.
// La connexion est donc faite ici, une seule fois, à la
// première requête.
let _client: any = null;
let _connecting: Promise<any> | null = null;
async function getClient(): Promise<any> {
  if (!_client) {
    _client = createClient({ connectionString });
    _connecting = _client.connect().catch((e: any) => {
      _client = null;
      _connecting = null;
      throw e;
    });
  }
  await _connecting;
  return _client;
}

export const sql: any = async (strings: TemplateStringsArray, ...values: any[]) => {
  const c = await getClient();
  return c.sql(strings, ...values);
};

const TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS telegram_settings (
    id INT PRIMARY KEY DEFAULT 1,
    channel_name TEXT, chat_id TEXT, token_hash TEXT,
    site_token TEXT, pin_hash TEXT, updated_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS saved_accounts (
    id TEXT PRIMARY KEY, provider TEXT, protocol TEXT, country TEXT,
    server_host TEXT, port INT, username TEXT, password TEXT,
    config TEXT, link TEXT, days INT, expires_at BIGINT,
    created_at BIGINT, favorite BOOLEAN DEFAULT FALSE,
    tested BOOLEAN DEFAULT FALSE, test_status TEXT DEFAULT '',
    tested_at BIGINT DEFAULT 0, note TEXT DEFAULT '',
    archived BOOLEAN DEFAULT FALSE, space_ids TEXT DEFAULT '[]',
    reminded3 BOOLEAN DEFAULT FALSE, reminded1 BOOLEAN DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS spaces (
    id TEXT PRIMARY KEY, name TEXT, created_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS channel_sources (
    id TEXT PRIMARY KEY, name TEXT, chat_id TEXT,
    is_default BOOLEAN DEFAULT FALSE, enabled BOOLEAN DEFAULT TRUE,
    created_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS channel_messages (
    id SERIAL PRIMARY KEY, update_id BIGINT UNIQUE, message_id BIGINT,
    source_id TEXT, source_name TEXT, chat_title TEXT,
    text TEXT, config_link TEXT, date BIGINT, read BOOLEAN DEFAULT FALSE,
    archived BOOLEAN DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS send_history (
    id SERIAL PRIMARY KEY, account_label TEXT, destination TEXT,
    method TEXT, ok BOOLEAN, detail TEXT, sent_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS account_history (
    id SERIAL PRIMARY KEY, provider TEXT, protocol TEXT, country TEXT,
    server_host TEXT, created_at BIGINT, deleted_at BIGINT
  )`,
];

// La base Prisma ne répond parfois jamais (connexion bloquée) :
// sans délai maximum, la fonction Vercel attend 300 s puis coupe.
// On limite chaque requête à 5 s : en cas de blocage, l'erreur
// remonte vite et l'appelant peut utiliser son repli (par exemple
// les réglages renvoient les variables d'environnement).
export function withTimeout<T>(p: Promise<T>, ms = 5000): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_resolve, reject) =>
      setTimeout(() => reject(new Error("Base de donnees : delai depasse (5 s)")), ms)
    ),
  ]);
}

export async function initDb(): Promise<void> {
  if (!hasDb) return;
  // Une requête par table : une seule requête multi-instructions
  // n'est pas acceptée par le pilote.
  const c = await getClient();
  for (const stmt of TABLES) {
    await withTimeout(c.query(stmt));
  }
}
