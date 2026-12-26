"use client";

import { Popover } from "radix-ui";
import type { ReactNode } from "react";

/** Text button that opens a small panel of secondary controls. */
export function PopoverButton({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="link-btn">{label}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover-panel" align="end" sideOffset={8} collisionPadding={12} aria-label={label}>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
