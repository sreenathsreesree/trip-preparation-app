import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText, Button, Card, EmptyState, ErrorState, Icon, LoadingState, Tag } from '@/components/ui';
import { formatDate, localDateOf } from '@/lib/dates';
import { countOf } from '@/lib/text';
import { colors, radii, spacing } from '@/theme';

import { useEnsureTemplatesLoaded } from '../hooks';
import { useTemplatesStore } from '../templatesStore';

/** The user's reusable lists (My gear → My saved lists). Each trip gets its own copy. */
export function SavedListsScreen() {
  useEnsureTemplatesLoaded();
  const templates = useTemplatesStore((state) => state.templates);
  const status = useTemplatesStore((state) => state.status);
  const error = useTemplatesStore((state) => state.error);
  const load = useTemplatesStore((state) => state.load);
  const create = () => router.push('/templates/new');

  return (
    <Screen testID="saved-lists-screen" bottomInset onRefresh={() => void load()}>
      <ScreenHeader
        showBack
        title="My saved lists"
        subtitle="Lists you use again and again. Add one to any trip; the trip keeps its own copy."
        trailing={<Button label="New list" icon="plus" size="sm" onPress={create} testID="templates-new" />}
      />
      {status === 'error' ? (
        <ErrorState message={error ?? 'Could not load your saved lists.'} onRetry={() => void load()} />
      ) : status !== 'ready' ? (
        <LoadingState label="Loading your lists…" />
      ) : templates.length === 0 ? (
        <EmptyState
          icon="file-document-multiple-outline"
          title="No saved lists yet"
          message="Make a list once, like a trek kit, and use it on every trip. You can also save a trip's lists from its Prepare page."
          action={{ label: 'Make a list', icon: 'plus', onPress: create }}
          testID="templates-empty"
        />
      ) : (
        <View style={styles.list}>
          {templates.map((template) => (
            <Card
              key={template.id}
              onPress={() => router.push({ pathname: '/templates/[templateId]', params: { templateId: template.id } })}
              accessibilityLabel={`${template.name}, ${countOf(template.taskCount, 'task')}`}
              accessibilityHint="Opens the saved list"
              testID={`template-card-${template.id}`}
            >
              <View style={styles.row}>
                <View style={styles.icon}>
                  <Icon name="file-document-multiple-outline" tone="info" />
                </View>
                <View style={styles.flex}>
                  <AppText variant="title" numberOfLines={1}>
                    {template.name}
                  </AppText>
                  {template.description ? (
                    <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
                      {template.description}
                    </AppText>
                  ) : null}
                  <View style={styles.tags}>
                    <Tag label={countOf(template.taskCount, 'task')} icon="checkbox-marked-outline" color={colors.info} />
                    <Tag label={countOf(template.sectionCount, 'list')} icon="format-list-group" />
                  </View>
                  <AppText variant="caption" tone="textMuted">
                    Edited {formatDate(localDateOf(template.updatedAt), { withYear: true })}
                  </AppText>
                </View>
                <Icon name="chevron-right" tone="textMuted" />
              </View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 44, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoSoft },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.xs },
});
