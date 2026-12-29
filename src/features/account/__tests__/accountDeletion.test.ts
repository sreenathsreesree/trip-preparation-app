import { accountDeletionAvailability, requestAccountDeletion, useAccountDeletion } from '../accountDeletion';
import { eraseAccountData, markAccountForErase } from '@/db/client';
import { useAuthStore } from '@/features/auth/authStore';
import { showMessage } from '@/lib/confirm';

const mockRpc = jest.fn();
const mockOrder: string[] = [];
jest.mock('@/db/client', () => ({
  markAccountForErase: jest.fn(async () => void mockOrder.push('mark')),
  eraseAccountData: jest.fn(async () => void mockOrder.push('erase')),
}));
jest.mock('@/lib/confirm', () => ({ showMessage: jest.fn() }));
jest.mock('@/features/auth/supabase', () => ({ getSupabase: () => ({ rpc: mockRpc }), isCloudConfigured: () => true, getAuthStorage: jest.fn() }));

const user = { id: 'user-1', email: 'a@example.com', name: 'Asha', avatarUrl: null };

beforeEach(() => {
  mockRpc.mockReset();
  mockOrder.length = 0;
  jest.mocked(eraseAccountData).mockClear();
  jest.mocked(showMessage).mockClear();
  useAccountDeletion.setState({ deleting: false, error: null });
  useAuthStore.setState({
    status: 'signedIn',
    user,
    notice: null,
    signOut: async () => {
      mockOrder.push('sign out');
      useAuthStore.setState({ status: 'guest', user: null, notice: 'signedOut' });
    },
  });
});

describe('whether deletion can be offered', () => {
  it.each([
    [{ data: true, error: null }, 'available'],
    [{ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }, 'unavailable'],
    [{ data: null, error: { code: '', message: 'TypeError: Network request failed' } }, 'unknown'],
  ])('%j → %s', async (reply, expected) => {
    mockRpc.mockResolvedValue(reply);
    expect(await accountDeletionAvailability()).toBe(expected);
    expect(mockRpc).toHaveBeenCalledWith('account_deletion_available');
  });
});

describe('deleting the account', () => {
  it('deletes on the server first, then signs out and erases this phone’s copy', async () => {
    mockRpc.mockImplementation(async () => {
      mockOrder.push('server');
      return { error: null };
    });
    await useAccountDeletion.getState().deleteAccount();
    expect(mockRpc).toHaveBeenCalledWith('delete_my_account', { p_confirm: 'DELETE' });
    expect(mockOrder).toEqual(['server', 'mark', 'sign out', 'erase']);
    expect(markAccountForErase).toHaveBeenCalledWith('user-1');
    expect(eraseAccountData).toHaveBeenCalledWith('user-1', expect.any(Function));
    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', notice: null });
    expect(showMessage).toHaveBeenCalledWith('Account deleted', expect.stringContaining('on this phone are gone'));
    expect(useAccountDeletion.getState()).toMatchObject({ deleting: false, error: null });
  });

  it('keeps everything, and stays signed in, when the server refuses or cannot be reached', async () => {
    mockRpc.mockResolvedValue({ error: { code: '', message: 'TypeError: Network request failed' } });
    await useAccountDeletion.getState().deleteAccount();
    expect(useAccountDeletion.getState().error).toMatch(/No connection/);
    mockRpc.mockResolvedValue({ error: { code: '23503', message: 'violates foreign key constraint' } });
    await useAccountDeletion.getState().deleteAccount();
    expect(useAccountDeletion.getState().error).toBe('Your account could not be deleted. Nothing was changed. Try again later.');
    expect(mockOrder).toEqual([]);
    expect(useAuthStore.getState().status).toBe('signedIn');
  });

  it('says so when the phone’s copy could not be erased yet', async () => {
    mockRpc.mockResolvedValue({ error: null });
    jest.mocked(eraseAccountData).mockRejectedValueOnce(new Error('locked'));
    await useAccountDeletion.getState().deleteAccount();
    expect(showMessage).toHaveBeenCalledWith('Account deleted', expect.stringContaining('next time you open'));
  });

  it('explains a cloud without the function', async () => {
    mockRpc.mockResolvedValue({ error: { code: 'PGRST202', message: 'missing' } });
    expect(await requestAccountDeletion()).toEqual({ status: 'failed', message: expect.stringContaining('isn’t switched on') });
  });

  it('does nothing without a signed-in account', async () => {
    useAuthStore.setState({ user: null });
    await useAccountDeletion.getState().deleteAccount();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
