import { createWorkspace, type Workspace, type WorkspaceInput } from '@/features/workspace/repo';
import type { Db } from '@/db/types';

export async function makeWorkspace(db: Db, overrides: Partial<WorkspaceInput> = {}): Promise<Workspace> {
  return createWorkspace(db, {
    name: 'Northlight Studio',
    currency: 'USD',
    locale: 'en-US',
    timezone: 'America/New_York',
    default_tax_rate_bp: 0,
    ...overrides,
  });
}

export const TODAY = '2026-12-01';
