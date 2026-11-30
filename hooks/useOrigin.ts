"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Devuelve `window.location.origin` de forma segura para SSR e hidratación en React 19
 * sin disparar `setState` dentro de `useEffect`.
 */
export function useOrigin(fallback = "http://localhost:3000"): string {
  return useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => fallback
  );
}
