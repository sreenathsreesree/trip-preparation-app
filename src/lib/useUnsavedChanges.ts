import { usePreventRemove } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { confirmAction } from './confirm';

/** Whether a form's values differ from what they were when it opened. */
export function useChanged(value: unknown): boolean {
  const current = JSON.stringify(value);
  const [opened] = useState(current);
  return current !== opened;
}

/**
 * Asks before a form with unsaved changes is closed, however it is closed: the close
 * button, Cancel, Android back, or a swipe. Call the returned function just before
 * leaving on purpose (after saving or deleting).
 */
export function useUnsavedChanges(changed: boolean, onDiscard?: () => void): () => void {
  const [leaving, setLeaving] = useState(false);
  const asking = useRef(false);
  const stopPreventing = usePreventRemove(changed && !leaving, ({ repeat }) => {
    if (asking.current) return;
    asking.current = true;
    void confirmAction({
      title: 'Discard your changes?',
      message: 'What you entered here has not been saved.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      destructive: true,
    }).then((discard) => {
      asking.current = false;
      if (!discard) return;
      onDiscard?.();
      setLeaving(true);
      repeat();
    });
  });
  return useCallback(() => {
    setLeaving(true);
    stopPreventing();
  }, [stopPreventing]);
}
