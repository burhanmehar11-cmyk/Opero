import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Db } from '@/db/types';
import { DbContext } from '@/providers/database-provider';
import { useWorkspaceState, WorkspaceProvider } from '@/providers/workspace-provider';
import { ThemeProvider } from '@/theme/theme-provider';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** Renders a screen with the real providers over a test database. */
export async function renderWithApp(ui: ReactElement, db: Db) {
  return await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <DbContext.Provider value={db}>
        <WorkspaceProvider>
          <ThemeProvider preference="light"><WhenReady>{ui}</WhenReady></ThemeProvider>
        </WorkspaceProvider>
      </DbContext.Provider>
    </SafeAreaProvider>,
  );
}

function WhenReady({ children }: { children: ReactElement }) {
  const { ready, workspace } = useWorkspaceState();
  return ready && workspace ? children : null;
}
