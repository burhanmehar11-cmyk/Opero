import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HtmlView } from '@/components/html-view';
import { Icon, type IconName } from '@/components/icon';
import { FadeIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { limitsEnforced, PRO_FEATURES, type ProFeature } from '@/features/billing/plans';
import { fileDataUri } from '@/features/documents/pdf';
import { renderDocumentHtml } from '@/features/documents/pdf-html';
import { businessSnapshot } from '@/features/documents/repo';
import { SAMPLE_CLIENT, sampleKind, sampleQuote } from '@/features/documents/sample-quote';
import { useToday } from '@/hooks/use-today';
import { useWorkspaceState } from '@/providers/workspace-provider';
import { DOCUMENT_INK } from '@/theme/document-colors';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** What every plan does — the core of quoting and getting paid stays free. */
const FREE: { icon: IconName; title: string; detail: string }[] = [
  { icon: 'document-text-outline', title: 'Quotes and invoices with your logo', detail: 'Numbered, dated, as a PDF or an image.' },
  { icon: 'resize-outline', title: 'Sizes to sq ft or m²', detail: 'Pieces × width × height works out the quantity.' },
  { icon: 'albums-outline', title: 'Sections, subtotals and specifications', detail: 'Aluminium, glass, labour — each under its own heading.' },
  { icon: 'logo-whatsapp', title: 'Send on WhatsApp or email', detail: 'From your own phone, with the PDF attached.' },
  { icon: 'cash-outline', title: 'Record payments', detail: 'See what is paid and what is still owed.' },
  { icon: 'cloud-offline-outline', title: 'Works offline', detail: 'Everything is saved on this phone.' },
];
const PRO: ProFeature[] = ['templates', 'payment_link', 'client_signature', 'deposits', 'recurring', 'attachments', 'reports'];

/** First run, after setup: a sample quote for your kind of work, then what's free and what's Pro. */
export default function OnboardingTour() {
  const { workspace } = useWorkspaceState();
  if (!workspace) return <ActivityIndicator style={{ flex: 1 }} />;
  return <Tour />;
}

function Tour() {
  const { workspace: ws } = useWorkspaceState();
  const today = useToday();
  const { colors } = useTheme();
  const [step, setStep] = useState<0 | 1>(0);
  const [logo, setLogo] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    fileDataUri(ws!.logo_uri).then((l) => live && setLogo(l)).catch(() => live && setLogo(null));
    return () => { live = false; };
  }, [ws]);

  const kind = sampleKind(ws!.business_type);
  const html = useMemo(() => {
    if (logo === undefined) return null;
    const doc = sampleQuote(kind, ws!.currency, today);
    return renderDocumentHtml({ doc, business: businessSnapshot(ws!), customer: { name: SAMPLE_CLIENT } as never, locale: ws!.locale, today, screen: true, logoDataUri: logo, look: { templateId: 'classic' } });
  }, [kind, logo, ws, today]);

  const next = () => {
    if (step === 0) return setStep(1);
    router.replace(limitsEnforced() ? { pathname: '/paywall', params: { from: 'onboarding' } } : '/onboarding/templates');
  };

  return (
    <Screen
      topInset
      scroll={false}
      footer={<Button title={step === 0 ? 'What else can Opero do?' : 'Continue'} size="lg" fullWidth onPress={next} />}
    >
      {step === 0 ? (
        <FadeIn style={{ flex: 1, gap: space.md }}>
          <View style={{ gap: space.xs }}>
            <Text variant="overline" color="textMuted">Sample — not saved</Text>
            <Text variant="title" accessibilityRole="header">This is how your quotes look</Text>
            <Text variant="callout" color="textMuted">
              {kind === 'installation'
                ? 'Sizes become sq ft, each section has a subtotal, and your specifications print before the prices.'
                : kind === 'trades'
                  ? 'Room sizes become m², materials and labour each get a subtotal.'
                  : 'Work grouped in sections, with a subtotal for each.'}
              {' '}Your name{ws!.logo_uri ? ' and logo are' : ' is'} already on it.
            </Text>
          </View>
          <View style={[styles.paper, { borderColor: colors.border }]}>
            {html ? <HtmlView html={html} accessibilityLabel="Sample quote with your business name" /> : <ActivityIndicator style={{ flex: 1 }} />}
          </View>
        </FadeIn>
      ) : (
        <FadeIn style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ gap: space.lg, paddingBottom: space.lg }} showsVerticalScrollIndicator={false}>
            <View style={{ gap: space.xs }}>
              <Text variant="title" accessibilityRole="header">What Opero can do</Text>
              <Text variant="callout" color="textMuted">Everything on this list is free. Pro adds more looks and ways to get paid.</Text>
            </View>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text variant="overline" color="textMuted">Free</Text>
              {FREE.map((f) => (
                <View key={f.title} style={styles.row} accessible accessibilityLabel={`${f.title}. ${f.detail}`}>
                  <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}><Icon name={f.icon} size={18} color="primary" /></View>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{f.title}</Text>
                    <Text variant="caption" color="textMuted">{f.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text variant="overline" color="textMuted">Pro</Text>
              {PRO.map((k) => (
                <View key={k} style={styles.row} accessible accessibilityLabel={`Pro: ${PRO_FEATURES[k].title}`}>
                  <View style={[styles.icon, { backgroundColor: colors.surfaceSunken }]}><Icon name="diamond-outline" size={16} color="textMuted" /></View>
                  <Text variant="body" style={{ flex: 1 }}>{PRO_FEATURES[k].title}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </FadeIn>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  paper: { flex: 1, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: DOCUMENT_INK.paper },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
