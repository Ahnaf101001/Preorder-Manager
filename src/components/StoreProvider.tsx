"use client";

import { createContext, useContext } from "react";
import { formatMoney } from "@/lib/money";
import type { StoreSettings } from "@/types/commerce";

const StoreContext = createContext<StoreSettings | null>(null);

export function StoreProvider({ settings, children }: { settings: StoreSettings; children: React.ReactNode }) {
  return <StoreContext.Provider value={settings}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const settings = useContext(StoreContext);
  if (!settings) throw new Error("useStore must be used inside <StoreProvider>");
  return {
    ...settings,
    /** Formats minor units; defaults to the store currency. */
    money: (minor: number, currency = settings.currency, opts?: { compact?: boolean }) => formatMoney(minor, currency, opts),
  };
}
