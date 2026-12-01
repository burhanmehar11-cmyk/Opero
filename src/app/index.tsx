import { Redirect } from 'expo-router';

import { useWorkspaceState } from '@/providers/workspace-provider';

export default function Index() {
  const { workspace } = useWorkspaceState();
  return <Redirect href={workspace ? '/(tabs)' : '/onboarding'} />;
}
