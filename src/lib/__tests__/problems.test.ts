import { Alert, Linking } from 'react-native';

import { countOf } from '../text';
import { localDateOf } from '../dates';
import { OFFLINE_MESSAGE, STORAGE_FULL_MESSAGE, isNetworkError, toErrorMessage } from '../errors';
import { installGlobalErrorHandling, onUnhandledRejection } from '../globalErrors';
import { openLink } from '../openLink';
import { clearProblems, loadProblems, PROBLEM_LIMIT, problemReport, recordProblem, redact, useProblemStore } from '../problemLog';

const mockDisk: { text: string | null; broken: boolean } = { text: null, broken: false };
jest.mock('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///app/' } },
  File: class {
    get exists() {
      return mockDisk.text !== null;
    }
    create() {
      mockDisk.text ??= '';
    }
    textSync() {
      return mockDisk.text;
    }
    writeSync(text: string) {
      if (mockDisk.broken) throw new Error('disk is full');
      mockDisk.text = text;
    }
  },
}));

beforeEach(() => {
  mockDisk.text = null;
  mockDisk.broken = false;
  useProblemStore.setState({ problems: [], loaded: false, visible: false });
});

describe('messages people see', () => {
  it.each([
    [new Error('Trip name is required.'), 'Trip name is required.'],
    [new Error('Call to function NativeDatabase.prepareAsync has been rejected. → Caused by: Error code 5: database is locked'), 'Fallback'],
    [new TypeError("Cannot read properties of undefined (reading 'id')"), 'Fallback'],
    [new Error('x'.repeat(400)), 'Fallback'],
    [new TypeError('Network request failed'), OFFLINE_MESSAGE],
    [new Error('SQLITE_FULL: database or disk is full'), STORAGE_FULL_MESSAGE],
    [undefined, 'Fallback'],
    [{ code: 'PGRST116' }, 'Fallback'],
    ['Choose a date first.', 'Choose a date first.'],
  ])('%s', (error, expected) => {
    expect(toErrorMessage(error, 'Fallback')).toBe(expected);
  });

  it('recognises a lost connection however it was thrown', () => {
    expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isNetworkError(new Error('Not a member of this trip'))).toBe(false);
  });
});

describe('the problem list on the phone', () => {
  it('leaves out anything personal', () => {
    const text = redact(
      'Failed for asha@example.com at https://abc.supabase.co/rest/v1/trips?id=eq.1 file:///data/user/0/app/files/a.jpg "Goa with Ravi" 15.29930 eyJhbGciOi.eyJzdWIiOiIx.c2ln 11111111-2222-4333-8444-555555555555',
    );
    expect(text).not.toMatch(/asha|rest\/v1|a\.jpg|Ravi|15\.2|eyJ|2222/);
    expect(text).toContain('https://abc.supabase.co/…');
  });

  it('keeps the newest twenty and one entry for a repeating failure, across restarts', () => {
    for (let i = 0; i < 25; i++) recordProblem(new Error(`Failure ${i}`), 'background');
    recordProblem(new Error('Failure 24'), 'background', { now: new Date('2027-01-01T00:00:00Z') });
    expect(useProblemStore.getState().problems).toHaveLength(PROBLEM_LIMIT);
    expect(useProblemStore.getState().problems[0]).toMatchObject({ at: '2027-01-01T00:00:00.000Z', detail: 'Failure 24' });
    useProblemStore.setState({ problems: [], loaded: false });
    expect(loadProblems()).toHaveLength(PROBLEM_LIMIT);
    clearProblems();
    useProblemStore.setState({ loaded: false });
    expect(loadProblems()).toEqual([]);
  });

  it('survives a damaged file and a full disk', () => {
    mockDisk.text = '{broken';
    expect(loadProblems()).toEqual([]);
    mockDisk.broken = true;
    expect(() => recordProblem(new Error('Failure'), 'crash')).not.toThrow();
    expect(problemReport(useProblemStore.getState().problems, { version: '0.1.0', platform: 'android 36' })).toMatch(/^Trip Prep 0\.1\.0 · android 36\n.* · crash · Failure$/);
  });
});

describe('failures nobody handled', () => {
  it('shows real ones and only records a lost connection', () => {
    onUnhandledRejection(new TypeError('Network request failed'));
    expect(useProblemStore.getState()).toMatchObject({ visible: false, problems: [expect.objectContaining({ source: 'background' })] });
    onUnhandledRejection(new Error('Rows are left'));
    expect(useProblemStore.getState().visible).toBe(true);
  });

  it('records a crash and still passes it to React Native', () => {
    const scope = globalThis as unknown as { ErrorUtils: { getGlobalHandler: () => jest.Mock; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } };
    const original = scope.ErrorUtils;
    const previous = jest.fn();
    let handler: (e: unknown, fatal?: boolean) => void = () => undefined;
    scope.ErrorUtils = { getGlobalHandler: () => previous, setGlobalHandler: (h) => void (handler = h) };
    try {
      installGlobalErrorHandling();
      handler(new Error('Boom'), true);
    } finally {
      scope.ErrorUtils = original;
    }
    expect(previous).toHaveBeenCalledWith(expect.any(Error), true);
    expect(useProblemStore.getState().problems[0]).toMatchObject({ source: 'crash', detail: 'Boom' });
  });
});

describe('opening links', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const open = jest.spyOn(Linking, 'openURL');
  beforeEach(() => {
    alert.mockClear();
    open.mockReset();
  });

  it('opens web links only, never another app’s address or a script', async () => {
    open.mockResolvedValue(undefined as never);
    expect(await openLink(' https://example.com/a?b=1 ')).toBe(true);
    for (const bad of ['javascript:alert(1)', 'intent://x#Intent;end', 'tel:123', 'file:///etc/hosts', 'https://a b', '']) expect(await openLink(bad)).toBe(false);
    expect(open).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledTimes(6);
  });

  it('says so when nothing on the phone can open it', async () => {
    open.mockRejectedValue(new Error('No Activity found'));
    expect(await openLink('https://example.com')).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not open the link', expect.any(String), expect.anything());
  });
});

describe('small wording helpers', () => {
  it('counts in words and keeps plain dates as they are', () => {
    expect([countOf(0, 'photo'), countOf(1, 'photo'), countOf(2, 'entry', 'entries')]).toEqual(['0 photos', '1 photo', '2 entries']);
    expect(localDateOf('2026-12-29')).toBe('2026-12-29');
    const late = new Date(2026, 11, 29, 0, 30); // half past midnight on this phone
    expect(localDateOf(late.toISOString())).toBe('2026-12-29');
  });
});
