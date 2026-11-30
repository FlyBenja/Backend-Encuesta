import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';

export function openDatabase(directory: string, initialUser: string, initialPassword: string) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const databasePath = path.join(directory, 'encuestas.sqlite');
  const db = new Database(databasePath);
  fs.chmodSync(databasePath, 0o600);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    -- Un agregado por candidato, departamento y municipio; nunca se almacenan votos individuales.
    CREATE TABLE IF NOT EXISTS tallies (
      candidate_id INTEGER NOT NULL REFERENCES candidates(id),
      department TEXT NOT NULL,
      municipality TEXT NOT NULL,
      total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
      PRIMARY KEY (candidate_id, department, municipality)
    );
  `);
  // Una cuenta de administración, sincronizada desde el entorno sin duplicarla.
  db.transaction(() => {
    db.prepare('DELETE FROM admins WHERE username <> ?').run(initialUser);
    const existing = db.prepare('SELECT password_hash FROM admins WHERE username = ?').get(initialUser) as {password_hash: string} | undefined;
    if (!existing) {
      db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run(initialUser, bcrypt.hashSync(initialPassword, 12));
      console.info('Administrador inicial creado');
    } else if (!bcrypt.compareSync(initialPassword, existing.password_hash)) {
      db.prepare('UPDATE admins SET password_hash = ? WHERE username = ?').run(bcrypt.hashSync(initialPassword, 12), initialUser);
      console.info('Contraseña de administrador actualizada');
    }
  })();
  return db;
}

export function openContactsDatabase(directory: string) {
  // Se mantiene en otra base, sin identificador de voto, candidato, fecha o marca de tiempo.
  const databasePath = path.join(directory, 'contactos.sqlite');
  const db = new Database(databasePath);
  fs.chmodSync(databasePath, 0o600);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  db.pragma('busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      address TEXT NOT NULL,
      neighborhood TEXT NOT NULL,
      department TEXT NOT NULL,
      municipality TEXT NOT NULL,
      phone TEXT NOT NULL
    );
  `);
  return db;
}
