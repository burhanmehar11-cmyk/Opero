/**
 * Local SQLite schema. Each migration runs once, in order, inside a transaction, and
 * PRAGMA user_version records progress. Never edit a shipped migration — add a new one.
 *
 * Conventions: TEXT UUID primary keys, workspace_id on tenant-owned rows, UTC ISO
 * timestamps, money as INTEGER minor units, quantities as INTEGER thousandths, rates as
 * INTEGER basis points. Composite foreign keys (workspace_id, x_id) enforce that related
 * rows belong to the same workspace.
 */
export const MIGRATIONS: string[] = [
  /* 1 — initial schema */ `
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  business_type TEXT,
  owner_name TEXT,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  locale TEXT NOT NULL,
  timezone TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  default_tax_rate_bp INTEGER NOT NULL DEFAULT 0 CHECK (default_tax_rate_bp BETWEEN 0 AND 10000),
  payment_terms_days INTEGER NOT NULL DEFAULT 14 CHECK (payment_terms_days BETWEEN 0 AND 365),
  quote_validity_days INTEGER NOT NULL DEFAULT 30 CHECK (quote_validity_days BETWEEN 0 AND 365),
  payment_instructions TEXT,
  document_footer TEXT,
  logo_uri TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  company TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, id)
);
CREATE INDEX customers_ws_name ON customers (workspace_id, archived_at, name COLLATE NOCASE);

CREATE TABLE customer_notes (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(trim(body)) > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id, customer_id) REFERENCES customers (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX customer_notes_customer ON customer_notes (customer_id, created_at);

CREATE TABLE documents (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('quote', 'invoice')),
  number TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'sent', 'accepted', 'declined', 'void')),
  customer_id TEXT,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  title TEXT,
  issue_date TEXT NOT NULL,
  due_date TEXT,
  discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'amount')),
  discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  notes TEXT,
  payment_instructions TEXT,
  business_snapshot TEXT,
  customer_snapshot TEXT,
  subtotal_minor INTEGER NOT NULL DEFAULT 0,
  discount_minor INTEGER NOT NULL DEFAULT 0,
  tax_minor INTEGER NOT NULL DEFAULT 0,
  total_minor INTEGER NOT NULL DEFAULT 0,
  source_quote_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  issued_at TEXT,
  sent_at TEXT,
  decided_at TEXT,
  voided_at TEXT,
  void_reason TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, id),
  UNIQUE (workspace_id, type, number),
  FOREIGN KEY (workspace_id, customer_id) REFERENCES customers (workspace_id, id) ON DELETE RESTRICT,
  CHECK (status = 'draft' OR number IS NOT NULL),
  CHECK (type = 'quote' OR status NOT IN ('accepted', 'declined'))
);
-- A quote converts to at most one invoice.
CREATE UNIQUE INDEX documents_source_quote ON documents (source_quote_id) WHERE source_quote_id IS NOT NULL;
CREATE INDEX documents_ws_type_status ON documents (workspace_id, type, status, issue_date);
CREATE INDEX documents_customer ON documents (customer_id);

CREATE TABLE document_items (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  description TEXT NOT NULL,
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli > 0),
  unit_price_minor INTEGER NOT NULL CHECK (unit_price_minor >= 0),
  tax_rate_bp INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bp BETWEEN 0 AND 10000),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id, document_id) REFERENCES documents (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX document_items_doc ON document_items (document_id, position);

CREATE TABLE payment_records (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  paid_on TEXT NOT NULL,
  method TEXT,
  reference TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id, document_id) REFERENCES documents (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX payment_records_doc ON payment_records (document_id);

CREATE TABLE document_counters (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('quote', 'invoice')),
  prefix TEXT NOT NULL,
  next_number INTEGER NOT NULL DEFAULT 1 CHECK (next_number > 0),
  PRIMARY KEY (workspace_id, type)
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT,
  document_id TEXT,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  notes TEXT,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
  due_at TEXT,
  reminder_at TEXT,
  notification_id TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id, customer_id) REFERENCES customers (workspace_id, id) ON DELETE CASCADE,
  -- Repositories clear document_id before deleting a draft (SET NULL would also null workspace_id).
  FOREIGN KEY (workspace_id, document_id) REFERENCES documents (workspace_id, id)
);
CREATE INDEX tasks_ws_status_due ON tasks (workspace_id, status, due_at);
CREATE INDEX tasks_customer ON tasks (customer_id);

CREATE TABLE activity_events (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('customer', 'task', 'document', 'note', 'payment', 'assistant')),
  entity_id TEXT NOT NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX activity_ws_created ON activity_events (workspace_id, created_at DESC);
CREATE INDEX activity_customer ON activity_events (customer_id, created_at DESC);

CREATE TABLE assistant_requests (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL CHECK (source IN ('text', 'voice')),
  input_text TEXT NOT NULL,
  parser TEXT NOT NULL,
  proposal_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('proposed', 'confirmed', 'cancelled')),
  result_json TEXT,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);
CREATE INDEX assistant_requests_ws ON assistant_requests (workspace_id, created_at DESC);

CREATE TABLE app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`,
  /* 2 — payment reversals, issuance usage ledger, amounts on activity */ `
ALTER TABLE payment_records ADD COLUMN kind TEXT NOT NULL DEFAULT 'payment' CHECK (kind IN ('payment', 'reversal'));
ALTER TABLE payment_records ADD COLUMN reverses_id TEXT REFERENCES payment_records(id);
ALTER TABLE payment_records ADD COLUMN reason TEXT;
-- A payment can be reversed at most once.
CREATE UNIQUE INDEX payment_records_reversal_once ON payment_records (reverses_id) WHERE reverses_id IS NOT NULL;

-- One row per document the first time it is issued; voids keep their row (usage is never refunded).
CREATE TABLE usage_events (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('document_issued')),
  document_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (kind, document_id)
);
CREATE INDEX usage_events_period ON usage_events (workspace_id, kind, period_key);

ALTER TABLE activity_events ADD COLUMN amount_minor INTEGER;
ALTER TABLE activity_events ADD COLUMN currency TEXT;
`,
  /* 3 — payment links, deposits, recurring invoices, expenses */ `
ALTER TABLE workspaces ADD COLUMN payment_link TEXT;
-- Copied from the workspace when a draft is created (like payment_instructions) and frozen on issue.
ALTER TABLE documents ADD COLUMN payment_link TEXT;
ALTER TABLE documents ADD COLUMN deposit_type TEXT NOT NULL DEFAULT 'none' CHECK (deposit_type IN ('none', 'percent', 'amount'));
ALTER TABLE documents ADD COLUMN deposit_value INTEGER NOT NULL DEFAULT 0 CHECK (deposit_value >= 0);
-- Cached like totals: recomputed for drafts, frozen on issue.
ALTER TABLE documents ADD COLUMN deposit_minor INTEGER NOT NULL DEFAULT 0 CHECK (deposit_minor >= 0);
ALTER TABLE documents ADD COLUMN recurring_id TEXT;
ALTER TABLE documents ADD COLUMN recurring_run_on TEXT;
-- Each occurrence of a schedule creates at most one draft.
CREATE UNIQUE INDEX documents_recurring_run ON documents (recurring_id, recurring_run_on) WHERE recurring_id IS NOT NULL;

CREATE TABLE recurring_invoices (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  -- An issued invoice whose content is copied into each new draft.
  template_document_id TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  start_on TEXT NOT NULL,
  end_on TEXT,
  run_count INTEGER NOT NULL DEFAULT 0 CHECK (run_count >= 0),
  next_run_on TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, id),
  FOREIGN KEY (workspace_id, template_document_id) REFERENCES documents (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX recurring_invoices_due ON recurring_invoices (workspace_id, status, next_run_on);

CREATE TABLE expenses (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  spent_on TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  -- Tax included in amount_minor, as printed on the receipt (0 when unknown).
  tax_minor INTEGER NOT NULL DEFAULT 0 CHECK (tax_minor >= 0 AND tax_minor <= amount_minor),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  category TEXT NOT NULL,
  vendor TEXT,
  notes TEXT,
  customer_id TEXT,
  document_id TEXT,
  receipt_uri TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Repositories clear these links before deleting a customer or draft.
  FOREIGN KEY (workspace_id, customer_id) REFERENCES customers (workspace_id, id),
  FOREIGN KEY (workspace_id, document_id) REFERENCES documents (workspace_id, id)
);
CREATE INDEX expenses_ws_date ON expenses (workspace_id, spent_on);
CREATE INDEX expenses_customer ON expenses (customer_id);
`,
  // 4 — What a line costs you (per unit, private: never printed on the PDF). NULL = not entered.
  `
ALTER TABLE document_items ADD COLUMN cost_minor INTEGER CHECK (cost_minor IS NULL OR cost_minor >= 0);
`,
  // 5 — Premium documents (D-047): template and accent, PAID stamp, signatures, notes, custom
  // fields, attachments and a saved items catalogue. Presentation fields freeze when issued.
  `
ALTER TABLE documents ADD COLUMN template_id TEXT;
ALTER TABLE documents ADD COLUMN accent_color TEXT CHECK (accent_color IS NULL OR (length(accent_color) = 7 AND substr(accent_color, 1, 1) = '#'));
ALTER TABLE documents ADD COLUMN show_paid_stamp INTEGER NOT NULL DEFAULT 1 CHECK (show_paid_stamp IN (0, 1));
ALTER TABLE documents ADD COLUMN signature_id TEXT;
ALTER TABLE documents ADD COLUMN client_signature TEXT;
ALTER TABLE documents ADD COLUMN client_signed_name TEXT;
ALTER TABLE documents ADD COLUMN client_signed_at TEXT;
ALTER TABLE documents ADD COLUMN head_note TEXT;
ALTER TABLE documents ADD COLUMN foot_note TEXT;
ALTER TABLE documents ADD COLUMN private_note TEXT;
ALTER TABLE documents ADD COLUMN custom_fields TEXT;
ALTER TABLE documents ADD COLUMN po_number TEXT;
ALTER TABLE documents ADD COLUMN shipping_minor INTEGER NOT NULL DEFAULT 0 CHECK (shipping_minor >= 0);
-- PDF label language; NULL = English. Frozen with the rest of the look when issued.
ALTER TABLE documents ADD COLUMN language TEXT CHECK (language IS NULL OR language IN ('en', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'id'));
ALTER TABLE documents ADD COLUMN font_size TEXT NOT NULL DEFAULT 'm' CHECK (font_size IN ('s', 'm', 'l'));
ALTER TABLE document_items ADD COLUMN unit TEXT;
ALTER TABLE document_items ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'amount'));
ALTER TABLE document_items ADD COLUMN discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0);

ALTER TABLE workspaces ADD COLUMN website TEXT;
-- The name of the tax number as printed (e.g. "VAT", "GSTIN", "NTN"); never a rate.
ALTER TABLE workspaces ADD COLUMN tax_label TEXT;
ALTER TABLE workspaces ADD COLUMN license_number TEXT;
ALTER TABLE customers ADD COLUMN shipping_address TEXT;
ALTER TABLE customers ADD COLUMN tax_id TEXT;

-- Reusable texts: terms & notes and payment instructions, picked into documents.
CREATE TABLE saved_texts (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('terms', 'payment')),
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  body TEXT NOT NULL CHECK (length(trim(body)) > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, id)
);
CREATE INDEX saved_texts_ws ON saved_texts (workspace_id, kind, title);

CREATE TABLE signatures (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('drawn', 'image')),
  -- Drawn: JSON {w, h, paths: string[]} in pad coordinates. Image: a file in app storage.
  strokes TEXT,
  image_uri TEXT,
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((kind = 'drawn' AND strokes IS NOT NULL) OR (kind = 'image' AND image_uri IS NOT NULL)),
  UNIQUE (workspace_id, id)
);
CREATE INDEX signatures_ws ON signatures (workspace_id, created_at);

CREATE TABLE catalog_items (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  details TEXT,
  unit TEXT,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  unit_price_minor INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_minor >= 0),
  tax_rate_bp INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bp BETWEEN 0 AND 10000),
  cost_minor INTEGER CHECK (cost_minor IS NULL OR cost_minor >= 0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, id)
);
CREATE INDEX catalog_items_ws_name ON catalog_items (workspace_id, archived, name);

CREATE TABLE document_attachments (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  uri TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id, document_id) REFERENCES documents (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX document_attachments_doc ON document_attachments (document_id, position);
`,
  // 6 — Trade quotations (D-050): specification sections, size-based lines, line sections,
  // a description-and-amount price table and signature lines. All presentation except the
  // measurement, which only explains how a line's quantity was worked out.
  `
ALTER TABLE documents ADD COLUMN specs TEXT;
ALTER TABLE documents ADD COLUMN table_style TEXT NOT NULL DEFAULT 'full' CHECK (table_style IN ('full', 'simple'));
ALTER TABLE documents ADD COLUMN section_subtotals INTEGER NOT NULL DEFAULT 0 CHECK (section_subtotals IN (0, 1));
ALTER TABLE documents ADD COLUMN sign_lines INTEGER NOT NULL DEFAULT 0 CHECK (sign_lines IN (0, 1));
ALTER TABLE document_items ADD COLUMN section TEXT;
ALTER TABLE document_items ADD COLUMN measure_unit TEXT CHECK (measure_unit IS NULL OR measure_unit IN ('ft', 'in', 'm', 'cm', 'mm'));
ALTER TABLE document_items ADD COLUMN measure_count_milli INTEGER CHECK (measure_count_milli IS NULL OR measure_count_milli > 0);
ALTER TABLE document_items ADD COLUMN measure_width_milli INTEGER CHECK (measure_width_milli IS NULL OR measure_width_milli > 0);
ALTER TABLE document_items ADD COLUMN measure_height_milli INTEGER CHECK (measure_height_milli IS NULL OR measure_height_milli > 0);
`,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Connection-level pragmas, applied every time a connection opens. */
export const CONNECTION_PRAGMAS = `PRAGMA foreign_keys = ON;`;
