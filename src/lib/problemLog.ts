import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { rawErrorText } from './errors';

/**
 * Unexpected failures, kept on this device only so they can be looked at or copied
 * into a message. Nothing here is ever sent anywhere.
 */
export interface Problem {
  at: string;
  /** Where it was caught: a screen, a background task, or the whole app. */
  source: 'screen' | 'background' | 'crash';
  detail: string;
}

export const PROBLEM_LIMIT = 20;
const DETAIL_MAX = 400;
const FILE_NAME = 'problems.json';
const WEB_KEY = 'trip-prep-problems';

/** Removes what could identify someone or open something: addresses, tokens, links' queries, file paths, coordinates. */
export function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(https?:\/\/[^\s/?#"')]+)[^\s"')]*/gi, '$1/…')
    .replace(/\b(?:file|content|data):[^\s"')]+/gi, '[file]')
    .replace(/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]+)?/g, '[token]')
    .replace(/\b[\w-]{32,}\b/g, '[id]')
    .replace(/-?\d{1,3}\.\d{4,}/g, '[number]')
    .replace(/(['"“‘]).{1,200}?(['"”’])/g, '$1…$2')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, DETAIL_MAX);
}

function parse(text: string | null): Problem[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(value)) return [];
    return value
      .filter((p): p is Problem => typeof p?.at === 'string' && typeof p?.detail === 'string' && ['screen', 'background', 'crash'].includes(p?.source))
      .slice(0, PROBLEM_LIMIT);
  } catch {
    return [];
  }
}

const webStorage = () => (globalThis as { localStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void } }).localStorage;

// Synchronous on purpose: after a crash there may be no time left for a promise.
function read(): Problem[] {
  try {
    if (Platform.OS === 'web') return parse(webStorage()?.getItem(WEB_KEY) ?? null);
    const file = new File(Paths.document, FILE_NAME);
    return file.exists ? parse(file.textSync()) : [];
  } catch {
    return [];
  }
}

function write(problems: Problem[]): void {
  try {
    const text = JSON.stringify(problems);
    if (Platform.OS === 'web') webStorage()?.setItem(WEB_KEY, text);
    else new File(Paths.document, FILE_NAME).writeSync(text);
  } catch {
    // Recording a problem must never cause another one.
  }
}

interface ProblemState {
  problems: Problem[];
  loaded: boolean;
  /** Set when something the user may be waiting for failed without its own message. */
  visible: boolean;
}

export const useProblemStore = create<ProblemState>()(() => ({ problems: [], loaded: false, visible: false }));

export function loadProblems(): Problem[] {
  const s = useProblemStore.getState();
  if (s.loaded) return s.problems;
  const problems = read();
  useProblemStore.setState({ problems, loaded: true });
  return problems;
}

export function recordProblem(error: unknown, source: Problem['source'], options: { show?: boolean; now?: Date } = {}): void {
  const detail = redact(rawErrorText(error)) || 'Unknown problem';
  const before = loadProblems();
  // The same failure repeating (a retry loop) stays one entry, with its latest time.
  const problems = [{ at: (options.now ?? new Date()).toISOString(), source, detail }, ...before.filter((p) => p.detail !== detail || p.source !== source)].slice(0, PROBLEM_LIMIT);
  useProblemStore.setState((s) => ({ problems, visible: s.visible || Boolean(options.show) }));
  write(problems);
}

export const dismissProblem = () => useProblemStore.setState({ visible: false });

export function clearProblems(): void {
  useProblemStore.setState({ problems: [], loaded: true, visible: false });
  write([]);
}

/** Plain text for the clipboard. */
export function problemReport(problems: readonly Problem[], app: { version: string; platform: string }): string {
  return [`Trip Prep ${app.version} · ${app.platform}`, ...problems.map((p) => `${p.at} · ${p.source} · ${p.detail}`)].join('\n');
}
