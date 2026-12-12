-- AI-Mentra: бастапқы схема
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('super_admin','teacher','student')),
  status TEXT NOT NULL DEFAULT 'invited',
  password_hash TEXT,
  data TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  last_login_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS invites (
  token_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('user','group')),
  user_id TEXT,
  group_id TEXT,
  created_by TEXT,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS entities (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  owner_id TEXT,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS idx_entities_owner ON entities(collection, owner_id);

CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  at TEXT NOT NULL,
  type TEXT NOT NULL,
  topic_id TEXT,
  exercise_id TEXT,
  correct INTEGER,
  score INTEGER,
  data TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_user_at ON events(user_id, at);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL,
  active_min REAL NOT NULL DEFAULT 0,
  device TEXT
);
CREATE INDEX IF NOT EXISTS idx_activity_user_end ON activity(user_id, end_ms);

CREATE TABLE IF NOT EXISTS logins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  at TEXT NOT NULL,
  ip TEXT,
  device TEXT,
  ok INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_logins_user ON logins(user_id, at);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at);

-- Оқу материалдарының файлдары (R2 орнына D1)
CREATE TABLE IF NOT EXISTS files (key TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS file_chunks (key TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (key, idx));

-- Неудачные попытки входа / смены пароля / приглашений (ограничение перебора; сервер создаёт таблицу сам)
CREATE TABLE IF NOT EXISTS auth_failures (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, email TEXT, ip TEXT, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_auth_failures_email ON auth_failures(kind, email, at);
CREATE INDEX IF NOT EXISTS idx_auth_failures_ip ON auth_failures(kind, ip, at);

-- Этап 2 (сервер добавляет сам, если колонок нет): защита от конфликтов правок и тайм-аут сессий
-- ALTER TABLE entities ADD COLUMN updated_by TEXT;
-- ALTER TABLE users ADD COLUMN updated_at TEXT;
-- ALTER TABLE users ADD COLUMN updated_by TEXT;
-- ALTER TABLE auth_sessions ADD COLUMN last_seen INTEGER;
-- CREATE INDEX IF NOT EXISTS idx_users_teacher ON users(json_extract(data, '$.teacherId'));
