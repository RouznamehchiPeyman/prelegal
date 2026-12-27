import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};

/** False in the server-rendered page, true once React has taken over in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}
