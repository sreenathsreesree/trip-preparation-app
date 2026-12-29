import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDate, formatDateLong, isValidISODate, todayISO, type ISODate } from '@/lib/dates';
import { selectionFeedback } from '@/lib/haptics';
import { colors, radii, sizes, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { DateRangeCalendar } from './DateRangeCalendar';
import { Icon } from './Icon';

export interface DateFieldProps {
  label: string;
  /** `YYYY-MM-DD`, or empty for no date. */
  value: ISODate | null | '';
  onChange: (value: ISODate | '') => void;
  /** Offers "Remove date" (for optional dates). */
  clearable?: boolean;
  /** Month shown first when there is no date yet (defaults to today). */
  openAt?: ISODate;
  helper?: string;
  disabled?: boolean;
  testID?: string;
}

/** A date chosen from a calendar, so nobody has to type a date format. */
export function DateField({ label, value, onChange, clearable = false, openAt, helper, disabled = false, testID }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const date = isValidISODate(value) ? value : null;
  const today = todayISO();
  const choose = (next: ISODate | '') => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View style={styles.container}>
      <AppText variant="label" tone="textSecondary">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${date ? formatDateLong(date) : 'no date'}`}
        accessibilityHint="Opens a calendar"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          selectionFeedback();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.shell, pressed && styles.pressed, disabled && styles.disabled]}
        testID={testID}
      >
        <Icon name="calendar-blank-outline" tone="textMuted" />
        <AppText variant="body" tone={date ? 'textPrimary' : 'textMuted'} style={styles.flex}>
          {date ? formatDate(date, { withYear: true }) : 'Choose a date'}
        </AppText>
      </Pressable>
      {helper ? (
        <AppText variant="caption" tone="textMuted">
          {helper}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={styles.root}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close calendar">
            <View style={styles.backdrop} />
          </Pressable>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} testID={testID ? `${testID}-sheet` : undefined} accessibilityViewIsModal>
            <ScrollView bounces={false} contentContainerStyle={styles.content}>
              <AppText variant="title">{label}</AppText>
              <DateRangeCalendar single startDate={date} endDate={date} openAt={openAt && isValidISODate(openAt) ? openAt : today} onChange={(range) => choose(range.startDate ?? '')} testID={testID ? `${testID}-calendar` : undefined} />
              <View style={styles.actions}>
                <Button label="Today" size="sm" variant="secondary" onPress={() => choose(today)} testID={testID ? `${testID}-today` : undefined} />
                {clearable && date ? <Button label="Remove date" size="sm" variant="ghost" onPress={() => choose('')} testID={testID ? `${testID}-clear` : undefined} /> : null}
                <Button label="Cancel" size="sm" variant="ghost" onPress={() => setOpen(false)} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  shell: {
    minHeight: sizes.inputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.surfaceRaised },
  disabled: { opacity: 0.6 },
  flex: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    width: '100%',
    maxWidth: sizes.maxContentWidth,
    maxHeight: '90%',
    alignSelf: 'center',
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.backgroundElevated,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  content: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
