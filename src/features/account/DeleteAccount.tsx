import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Collapsible, Notice, TextField } from '@/components/ui';
import { spacing } from '@/theme';

import { accountDeletionAvailability, useAccountDeletion, type DeletionAvailability } from './accountDeletion';

const WORD = 'DELETE';

const EFFECTS = [
  'Your backup in the Trip Prep cloud and your sign-in are deleted for good.',
  'This account’s trips, photos, documents and lists are removed from this phone. Guest trips stay.',
  'Group trips you own pass to another member. A group trip with nobody else in it is deleted.',
  'Your shared journal entries are removed. Shared expenses and plans stay for the group, shown as “Former member”.',
  'Photos you backed up to your own Google Drive stay there. You can delete them in Google Drive.',
];

/** Deleting the account: what happens, a typed confirmation, and the honest state when the cloud can't do it yet. */
export function DeleteAccount() {
  const deleting = useAccountDeletion((s) => s.deleting);
  const error = useAccountDeletion((s) => s.error);
  const deleteAccount = useAccountDeletion((s) => s.deleteAccount);
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<DeletionAvailability | null>(null);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) return;
    let current = true;
    void accountDeletionAvailability().then((a) => {
      if (current) setAvailable(a);
    });
    return () => {
      current = false;
    };
  }, [open]);

  return (
    <Collapsible title="Delete account" icon="account-remove-outline" open={open} onOpenChange={setOpen} testID="account-delete">
      {available === null ? (
        <AppText variant="caption" tone="textMuted">
          Checking…
        </AppText>
      ) : available === 'unknown' ? (
        <Notice tone="info" title="You need a connection" message="Deleting an account needs the internet. Open this again when you are online." testID="account-delete-offline" />
      ) : available === 'unavailable' ? (
        <Notice tone="info" title="Not switched on yet" message="Account deletion isn’t switched on in the Trip Prep cloud yet." testID="account-delete-unavailable" />
      ) : (
        <View style={styles.body}>
          <AppText variant="body">This cannot be undone.</AppText>
          {EFFECTS.map((text) => (
            <AppText key={text} variant="caption" tone="textSecondary">
              • {text}
            </AppText>
          ))}
          <TextField label={`Type ${WORD} to confirm`} value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} testID="account-delete-word" />
          {error ? <Notice tone="danger" title="Not deleted" message={error} testID="account-delete-error" /> : null}
          <Button
            label="Delete my account"
            icon="delete-outline"
            variant="danger"
            disabled={typed.trim() !== WORD || deleting}
            loading={deleting}
            onPress={() => void deleteAccount()}
            testID="account-delete-confirm"
          />
        </View>
      )}
    </Collapsible>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.sm },
});
