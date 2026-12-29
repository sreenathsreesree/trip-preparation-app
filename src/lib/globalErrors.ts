import { Platform } from 'react-native';

import { isNetworkError } from './errors';
import { recordProblem } from './problemLog';

interface ErrorUtilsLike {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
}
interface HermesLike {
  enablePromiseRejectionTracker?: (options: { allRejections: boolean; onUnhandled: (id: number, error: unknown) => void; onHandled: (id: number) => void }) => void;
}

/** A failure nobody handled. Losing the connection in the background is normal on a trip, so that alone is not shown. */
export function onUnhandledRejection(error: unknown): void {
  recordProblem(error, 'background', { show: !isNetworkError(error) });
}

let installed = false;

/**
 * Release builds of React Native drop unhandled promise rejections without a trace
 * (their tracker is development-only). This records them, and crashes, on the device.
 */
export function installGlobalErrorHandling(): void {
  if (installed) return;
  installed = true;
  if (Platform.OS === 'web') {
    const target = globalThis as { addEventListener?: (type: string, listener: (event: { reason?: unknown }) => void) => void };
    target.addEventListener?.('unhandledrejection', (event) => onUnhandledRejection(event.reason));
    return;
  }
  const scope = globalThis as unknown as { ErrorUtils?: ErrorUtilsLike; HermesInternal?: HermesLike };
  const previous = scope.ErrorUtils?.getGlobalHandler();
  scope.ErrorUtils?.setGlobalHandler((error, isFatal) => {
    recordProblem(error, isFatal ? 'crash' : 'background', { show: !isFatal });
    previous?.(error, isFatal);
  });
  // In development React Native installs its own tracker (with the red box); keep it.
  if (!__DEV__) {
    scope.HermesInternal?.enablePromiseRejectionTracker?.({
      allRejections: true,
      onUnhandled: (_id, error) => onUnhandledRejection(error),
      onHandled: () => undefined,
    });
  }
}
