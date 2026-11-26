-- Favoritos como o FEAT-020 (9fb73fa) criava: esquema 1. Não mude este arquivo.
CREATE TABLE nodes (
  id INTEGER PRIMARY KEY,
  parent_id INTEGER REFERENCES nodes (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('folder', 'bookmark')),
  title TEXT NOT NULL,
  url TEXT,
  position INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX nodes_parent ON nodes (parent_id, position);
INSERT INTO nodes (id, parent_id, kind, title, url, position, created_at) VALUES
  (1, NULL, 'folder', 'Trabalho', NULL, 0, 1795000000000),
  (2, 1, 'bookmark', 'Caixa de entrada', 'https://exemplo.com/caixa', 0, 1795000000001),
  (3, 1, 'bookmark', 'Intranet', 'http://intranet.test:8080/', 1, 1795000000002),
  (4, NULL, 'bookmark', 'Banco', 'https://banco.com.br/', 1, 1795000000003);
PRAGMA user_version = 1;
