-- 情侣空间：单文档存储（整份 state 以 JSON 保存）
CREATE TABLE IF NOT EXISTS doc (
  id TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
