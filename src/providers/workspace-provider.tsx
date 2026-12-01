import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { getSettings, type AppSettings, DEFAULT_SETTINGS } from '@/features/settings/repo';
import { getWorkspace, type Workspace } from '@/features/workspace/repo';
import { useLiveQuery } from '@/hooks/use-live-query';

import { useDb } from './database-provider';

interface WorkspaceState {
  workspace: Workspace | null;
  /** Last non-null workspace — keeps mounted screens stable while data is being erased. */
  lastWorkspace: Workspace | null;
  settings: AppSettings;
  ready: boolean;
}

const Ctx = createContext<WorkspaceState>({ workspace: null, lastWorkspace: null, settings: DEFAULT_SETTINGS, ready: false });

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const ws = useLiveQuery(() => getWorkspace(db), ['workspaces'], [db]);
  const settings = useLiveQuery(() => getSettings(db), ['app_settings'], [db]);
  const [lastWorkspace, setLastWorkspace] = useState<Workspace | null>(null);
  if (ws.data && ws.data !== lastWorkspace) setLastWorkspace(ws.data);
  const value = useMemo<WorkspaceState>(
    () => ({
      workspace: ws.data ?? null,
      lastWorkspace: ws.data ?? lastWorkspace,
      settings: settings.data ?? DEFAULT_SETTINGS,
      ready: ws.data !== undefined && settings.data !== undefined,
    }),
    [ws.data, settings.data, lastWorkspace],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useWorkspaceState = () => useContext(Ctx);

/** The active workspace. Only call from screens rendered after onboarding. */
export function useWorkspace(): Workspace {
  const { workspace, lastWorkspace } = useContext(Ctx);
  const ws = workspace ?? lastWorkspace;
  if (!ws) throw new Error('No workspace — onboarding has not completed');
  return ws;
}

export const useSettings = () => useContext(Ctx).settings;
