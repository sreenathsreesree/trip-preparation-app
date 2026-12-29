import { create } from 'zustand';

import { eraseAccountData, markAccountForErase } from '@/db/client';
import { useAuthStore } from '@/features/auth/authStore';
import { getSupabase } from '@/features/auth/supabase';
import { showMessage } from '@/lib/confirm';
import { isNetworkError, OFFLINE_MESSAGE } from '@/lib/errors';
import { deleteAppFile } from '@/lib/imageStore';

/** Whether this Trip Prep cloud can delete accounts: `unknown` when it could not be asked. */
export type DeletionAvailability = 'available' | 'unavailable' | 'unknown';

/** The function does not exist on the server (the migration has not been deployed). */
const isMissing = (error: unknown) => ['PGRST202', '42883'].includes((error as { code?: string } | null)?.code ?? '');

export async function accountDeletionAvailability(): Promise<DeletionAvailability> {
  const client = getSupabase();
  if (!client) return 'unavailable';
  try {
    const { data, error } = await client.rpc('account_deletion_available');
    if (error) return isMissing(error) ? 'unavailable' : 'unknown';
    return data === true ? 'available' : 'unavailable';
  } catch {
    return 'unknown';
  }
}

export type DeletionResult = { status: 'deleted' } | { status: 'failed'; message: string };

/** Asks the server to delete the signed-in account. Repeating it after a lost reply is safe. */
export async function requestAccountDeletion(): Promise<DeletionResult> {
  const client = getSupabase();
  if (!client) return { status: 'failed', message: 'Accounts are not available in this build.' };
  let failure: unknown;
  try {
    const { error } = await client.rpc('delete_my_account', { p_confirm: 'DELETE' });
    if (!error) return { status: 'deleted' };
    failure = error;
  } catch (error) {
    failure = error;
  }
  if (isMissing(failure)) return { status: 'failed', message: 'Account deletion isn’t switched on in the Trip Prep cloud yet.' };
  if (isNetworkError(failure)) return { status: 'failed', message: OFFLINE_MESSAGE };
  return { status: 'failed', message: 'Your account could not be deleted. Nothing was changed. Try again later.' };
}

interface AccountDeletionState {
  deleting: boolean;
  error: string | null;
  /** Deletes the account on the server, then signs out and erases its data from this phone. */
  deleteAccount: () => Promise<void>;
}

export const useAccountDeletion = create<AccountDeletionState>()((set, get) => ({
  deleting: false,
  error: null,

  async deleteAccount() {
    const user = useAuthStore.getState().user;
    if (!user || get().deleting) return;
    set({ deleting: true, error: null });
    try {
      const result = await requestAccountDeletion();
      if (result.status === 'failed') {
        // Nothing was deleted: the server does all of it or none of it.
        set({ error: result.message });
        return;
      }
      // Written down first, so closing the app now cannot leave the data on the phone.
      await markAccountForErase(user.id).catch(() => undefined);
      await useAuthStore.getState().signOut();
      const erased = await eraseAccountData(user.id, deleteAppFile).then(
        () => true,
        () => false, // Finished the next time the app starts.
      );
      // Replaces the sign-out note, which says the trips are still here.
      useAuthStore.getState().clearMessages();
      showMessage(
        'Account deleted',
        erased
          ? 'Your account, its backup and its trips on this phone are gone. You can keep using Trip Prep as a guest.'
          : 'Your account and its backup are gone. Its trips on this phone will be removed the next time you open Trip Prep.',
      );
    } finally {
      set({ deleting: false });
    }
  },
}));
