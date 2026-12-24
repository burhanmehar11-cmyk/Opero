import { useLocalSearchParams } from 'expo-router';

import { CustomerDetail } from '@/components/screens/customer-detail';

export default function CustomerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CustomerDetail id={id} />;
}
