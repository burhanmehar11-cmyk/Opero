import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HtmlView } from '@/components/html-view';
import { FadeIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { templateGalleryHtml } from '@/features/documents/template-gallery';
import { lookAccess, ONBOARDING_IDS } from '@/features/documents/template-picks';
import { DEFAULT_TEMPLATE_ID, getTemplate } from '@/features/documents/templates';
import { useTemplateCards } from '@/features/documents/use-template-cards';
import { setSetting } from '@/features/settings/repo';
import { useAction } from '@/hooks/use-action';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useWorkspaceState } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

const PICKS = ONBOARDING_IDS.map((id) => getTemplate(id));

/** First run, after setup: pick the look for your invoices (swipe), or keep the default. */
export default function OnboardingTemplates() {
  const { workspace } = useWorkspaceState();
  if (!workspace) return <ActivityIndicator style={{ flex: 1 }} />;
  return <Picker />;
}

function Picker() {
  const db = useDb();
  const { colors } = useTheme();
  const pro = useProFeature('templates');
  const [index, setIndex] = useState(0);
  const cards = useTemplateCards(PICKS, null);
  const html = useMemo(
    () => (cards ? templateGalleryHtml({ mode: 'carousel', cards, selected: null, moreCard: true, colors: { background: colors.background, text: colors.text } }) : null),
    [cards, colors.background, colors.text],
  );
  const onMore = index >= PICKS.length;
  const current = PICKS[Math.min(index, PICKS.length - 1)]!;
  const { locked } = lookAccess(current.id, null, pro.allowed);

  const finish = useCallback(async (templateId: string) => {
    await setSetting(db, 'documentTemplate', templateId);
    await setSetting(db, 'documentAccent', null);
    haptic('success');
    router.replace('/(tabs)');
  }, [db]);

  const [use, using] = useAction(async () => {
    if (onMore) return router.push({ pathname: '/templates', params: { from: 'onboarding' } });
    if (locked) return pro.upgrade();
    await finish(current.id);
  });
  const [skip] = useAction(() => finish(DEFAULT_TEMPLATE_ID));

  const onMessage = useCallback((m: string) => {
    if (m.startsWith('index:')) setIndex(Number(m.slice(6)) || 0);
    else if (m === 'more') router.push({ pathname: '/templates', params: { from: 'onboarding' } });
    else if (m.startsWith('pick:')) haptic('selection');
  }, []);

  return (
    <Screen
      topInset
      scroll={false}
      footer={
        <>
          <Button
            title={onMore ? 'See all templates' : locked ? `Continue with Pro` : `Use ${current.name}`}
            icon={locked && !onMore ? 'diamond' : undefined}
            size="lg"
            fullWidth
            loading={using}
            onPress={use}
          />
          <Button title="Keep the default template" variant="link" fullWidth onPress={skip} />
        </>
      }
    >
      <FadeIn>
        <Text variant="title" style={styles.title}>Choose a look for your invoices</Text>
        <Text variant="callout" color="textMuted" style={styles.center}>Swipe to compare. You can change it any time, or per document.</Text>
      </FadeIn>
      <View style={styles.stage}>
        {html ? <HtmlView html={html} scripts scrollEnabled={false} onMessage={onMessage} accessibilityLabel="Template examples" /> : <ActivityIndicator style={{ marginTop: space.huge }} />}
      </View>
      <Text variant="caption" color="textMuted" style={styles.center}>
        {onMore ? '24 templates in 6 styles' : `${current.name} · ${current.pro ? 'Pro' : 'Free'} · example invoice with your business name`}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center', marginBottom: space.xs },
  center: { textAlign: 'center' },
  stage: { flex: 1, marginHorizontal: -20, marginTop: space.sm },
});
