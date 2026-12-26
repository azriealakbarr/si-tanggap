"use client";

import { useSyncExternalStore } from "react";

/**
 * Subscribes to an attribute on <html>, which the pre-paint boot script
 * (theme-boot.ts) sets before hydration. Server snapshot is the default.
 */
export function useRootAttribute<T>(
  attribute: string,
  read: (root: HTMLElement) => T,
  serverValue: T,
): T {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: [attribute],
      });
      return () => observer.disconnect();
    },
    () => read(document.documentElement),
    () => serverValue,
  );
}
