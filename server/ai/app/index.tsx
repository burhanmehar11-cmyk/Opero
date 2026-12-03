import { Text, View } from 'react-native';

/** The endpoint lives at /api/assist; this page only says what the host is. */
export default function Home() {
  return (
    <View style={{ padding: 24 }}>
      <Text>Opero AI endpoint. Used by the Opero app; there is nothing to see here.</Text>
    </View>
  );
}
