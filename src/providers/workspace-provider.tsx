import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { getSettings, type AppSettings, DEFAULT_SETTINGS } from '@/features/settings/repo';
import { getWorkspace, type Workspace } from '@/features/workspace/repo';
import { useLiveQuery } from '@/hooks/use-live-query';

import { useDb } from './database-provider';

interface WorkspaceState {
  workspace: Workspace | null;
  settings: AppSettings;
  ready: boolean;
}

const Ctx = createContext<WorkspaceState>({ workspace: null, settings: DEFAULT_SETTINGS, ready: false });

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const ws = useLiveQuery(() => getWorkspace(db), ['workspaces'], [db]);
  const settings = useLiveQuery(() => getSettings(db), ['app_settings'], [db]);
  const value = useMemo<WorkspaceState>(
    () => ({
      workspace: ws.data ?? null,
      settings: settings.data ?? DEFAULT_SETTINGS,
      ready: ws.data !== undefined && settings.data !== undefined,
    }),
    [ws.data, settings.data],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useWorkspaceState = () => useContext(Ctx);

/** The active workspace. Only call from screens rendered after onboarding. */
export function useWorkspace(): Workspace {
  const { workspace } = useContext(Ctx);
  if (!workspace) throw new Error('No workspace — onboarding has not completed');
  return workspace;
}

export const useSettings = () => useContext(Ctx).settings;
