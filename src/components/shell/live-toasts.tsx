"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Toaster, toast } from "sonner";
import { useStore } from "@/lib/store";

/** Events every open desk should notice, whichever desk caused them. */
const MESSAGES: Record<string, { title: string; description: string }> = {
  "policy.approved": {
    title: "Letter signed",
    description: "Copies are with Pertamina, the pumps and citizens.",
  },
  "diversion.approved": {
    title: "Tankers sent",
    description: "Extra fuel leaves Malang and Surabaya for Jember.",
  },
  "report.submitted": { title: "New citizen report", description: "Waiting for verification." },
  "demo.reset": { title: "Started over", description: "Every desk is back at the opening crisis." },
};

export function LiveToasts() {
  const { lastSync } = useStore();
  useEffect(() => {
    const message = lastSync ? MESSAGES[lastSync.type] : undefined;
    // One id per event type, so repeats replace the toast instead of piling up.
    if (lastSync && message) toast(message.title, { id: lastSync.type, description: message.description });
  }, [lastSync]);
  // News from the last desk must not cover the buttons of the next one.
  const pathname = usePathname();
  useEffect(() => {
    toast.dismiss();
  }, [pathname]);
  return <Toaster position="bottom-left" offset={{ bottom: 72, left: 24 }} mobileOffset={{ bottom: 116, left: 12, right: 12 }} toastOptions={{ className: "desk-toast" }} />;
}
