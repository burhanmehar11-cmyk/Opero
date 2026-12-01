# API & contracts

This release has **no network API**. The contracts below are the local repository layer (stable, tested) and the planned cloud contract that will mirror it.

## Error codes (`src/lib/errors.ts`)
`validation` · `not_found` · `conflict` · `limit` · `auth` · `quota` · `offline` · `provider_unavailable`. Repositories throw `AppError(code, userMessage, details?)`; `details.field` names the invalid input.

## Local repositories
| Module | Key functions |
|---|---|
| `features/workspace/repo` | `createWorkspace`, `getWorkspace`, `updateWorkspace`, `getCounterPrefixes`, `setCounterPrefix` |
| `features/customers/repo` | `listCustomers`, `createCustomer`, `updateCustomer`, `setCustomerArchived`, `customerDependencies`, `deleteCustomer`, `findCustomersByName`, notes: `addNote`, `updateNote`, `deleteNote`, `listNotes` |
| `features/tasks/repo` + `service` | `listTasks(filter)`, `createTask`, `updateTask`, `setTaskStatus`, `snoozeTask`, `deleteTask`; service variants keep OS reminders in sync |
| `features/documents/repo` | `createDraft`, `updateDraft`, `addItem`/`updateItem`/`removeItem`/`moveItem`, `issueDocument`, `markSent`, `markAccepted`, `markDeclined`, `voidDocument`, `duplicateDocument`, `convertQuoteToInvoice`, `recordPayment`, `deletePayment`, `listDocuments`, `getDocument`, `deriveState`, `receivablesByCurrency` |
| `features/assistant/*` | `parseInstruction`, `parseWithProviders`, `validateProposal`, `resolveProposal`, `chooseCandidate`, `confirmProposal`, `undoCapture`, `listAssistantHistory` |
| `features/search/repo` | `searchRecords(query, { kinds, customerId, from, to })` |
| `features/backup/backup` | `exportBackup`, `readBackup`, `restoreBackup`, `eraseAllData` |
| `features/billing/plans` | `getUsage`, `checkLimit`, `PLANS` |

## Assistant proposal schema v1 (`features/assistant/schema.ts`)
```json
{
  "version": 1,
  "intent": "multi",
  "actions": [
    { "type": "create_quote_draft", "ref": "d1", "customer": { "kind": "new", "ref": "c1", "name": "John" },
      "currency": "USD", "title": "Website design",
      "items": [{ "description": "Website design", "quantity_milli": 1000, "unit_price_minor": 50000 }] },
    { "type": "create_task", "title": "Follow up on quote for John", "due_at": "2026-12-04T15:00:00.000Z",
      "reminder_at": "2026-12-04T15:00:00.000Z", "customer": { "kind": "new", "ref": "c1", "name": "John" }, "document_ref": "d1" }
  ],
  "missing_fields": [],
  "clarification_question": null,
  "assumptions": [],
  "source_record_ids": []
}
```
Rules: unknown actions/keys rejected; ≤ 5 actions; ≤ 20 items; money integers ≥ 0; ISO instants; `customer.kind = unresolved` blocks confirmation.

## Backup format v1
`{ format: "opero-backup", version: 1, schema_version, exported_at, app, data: { <table>: Row[] } }` for all tables in FK order. Restore validates, rejects newer schema versions and unknown columns, runs in one transaction and checks foreign keys.

## Planned cloud contract (requires approval)
Supabase Edge Functions, JSON over HTTPS, `Authorization: Bearer <supabase JWT>`, `x-request-id` echoed:
- `POST /assistant/parse` `{ text, locale, timezone, currency }` → proposal v1 (never writes). Quotas + kill switch server-side.
- `POST /assistant/confirm` `{ idempotency_key, proposal }` → created records (atomic RPC).
- `POST /documents/:id/issue`, `POST /documents/:id/convert` — transactional RPCs.
- `POST /account/export`, `DELETE /account` — export and cascade delete incl. storage.
- `POST /billing/revenuecat-webhook` — signature-verified entitlement reconciliation.
Retry rules: idempotent endpoints retry with backoff on `offline`/5xx; `validation`/`conflict` never retry.
