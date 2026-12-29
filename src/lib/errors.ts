/** Text that comes from the system rather than from this app: it means nothing to a traveller. */
const TECHNICAL =
  /call to function|caused by:|error code \d|sqlite|database (?:table )?is locked|constraint failed|no such (table|column|function)|syntax error|near ".*": |undefined is not|cannot read propert|is not a function|is not defined|is not iterable|maximum call stack|unexpected (token|end of)|json (parse|input)|invalid (iso date|time value)|enoent|eacces|java\.|kotlin\.|expo\.modules|native ?module|pgrst|duplicate key|violates|row-level security|schema cache|jwt|permission denied for|<!doctype|\bat [\w$.]+ \(/i;
const NETWORK = /network ?request failed|failed to fetch|fetch failed|networkerror|load failed|unable to resolve host|internet connection appears|econn|enotfound|timed? ?out|aborted/i;
const STORAGE_FULL = /disk is full|no space left|enospc|quota ?exceeded|sqlite_full/i;

export const OFFLINE_MESSAGE = 'No connection right now. Check your internet and try again.';
export const STORAGE_FULL_MESSAGE = 'This phone’s storage is full. Free some space and try again.';

/** The raw text of any thrown value, for the on-device problem list (never shown as the main message). */
export function rawErrorText(error: unknown): string {
  if (error instanceof Error) return `${error.name === 'Error' ? '' : `${error.name}: `}${error.message}`.trim();
  if (typeof error === 'string') return error.trim();
  if (error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string') return (error as { message: string }).message;
  return '';
}

export const isNetworkError = (error: unknown): boolean => NETWORK.test(rawErrorText(error));

/** A programming or system error rather than a message written for the user. */
function isTechnical(error: unknown, text: string): boolean {
  if (error instanceof TypeError || error instanceof ReferenceError || error instanceof SyntaxError) return true;
  return TECHNICAL.test(text) || text.length > 300;
}

/**
 * Turns any thrown value into a message that is safe to show to users. The app's own
 * messages are kept; database, network and programming errors become plain words.
 */
export function toErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  const text = error instanceof Error || typeof error === 'string' ? (error instanceof Error ? error.message : error).trim() : '';
  if (!text) return fallback;
  if (STORAGE_FULL.test(text)) return STORAGE_FULL_MESSAGE;
  if (NETWORK.test(text)) return OFFLINE_MESSAGE;
  return isTechnical(error, text) ? fallback : text;
}
