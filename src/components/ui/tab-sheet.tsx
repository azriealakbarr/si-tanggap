"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";

interface TabItem {
  id: string;
  label: string;
  /** Short figure beside the label, so a closed tab still reports its state. */
  badge?: string;
  /** Tone utilities of the badge; neutral when omitted. */
  tone?: string;
  content: ReactNode;
}

/** White sheet whose panels share one place on the page; the first tab opens by default. */
export function TabSheet({ label, tabs }: { label: string; tabs: readonly TabItem[] }) {
  return (
    <Tabs.Root defaultValue={tabs[0]?.id} className="ws-sheet">
      <Tabs.List aria-label={label} className="tab-list">
        {tabs.map((tab) => (
          <Tabs.Trigger key={tab.id} value={tab.id} className="tab-trigger">
            {tab.label}
            {tab.badge ? <span className={`tag ${tab.tone ?? "bg-subtle text-ink"}`}>{tab.badge}</span> : null}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Content key={tab.id} value={tab.id} className="ws-sheet-pad">
          {tab.content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
