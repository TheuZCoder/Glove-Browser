-- Histórico como o FEAT-019 (dd97914) criava: esquema 1. Não mude este arquivo: ele é o
-- disco de quem já usava o Glove. Uma migração nova precisa ler isto.
CREATE TABLE pages (
  id INTEGER PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  last_visit INTEGER NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX pages_last_visit ON pages (last_visit);
-- Datas relativas a 2026-11-26T12:00:00Z (1795694400000).
INSERT INTO pages (id, url, title, last_visit, visit_count) VALUES
  (1, 'https://exemplo.com/caixa', 'Caixa de entrada', 1795690800000, 12),
  (2, 'https://mail.exemplo.com/', 'E-mail', 1795687200000, 3),
  (3, 'https://banco.com.br/', 'Banco', 1795600000000, 1),
  (4, 'https://velho.test/', 'De 100 dias atrás', 1787054400000, 1);
PRAGMA user_version = 1;
