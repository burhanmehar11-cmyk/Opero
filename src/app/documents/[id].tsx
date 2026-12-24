import { useLocalSearchParams } from 'expo-router';

import { DocumentScreen } from '@/components/screens/document-detail';

export default function DocumentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DocumentScreen id={id} />;
}
