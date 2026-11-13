import { createContext, useContext, type ReactNode } from "react";
import { useAppState } from "./hooks/useAppState";

const AppStateContext = createContext<ReturnType<typeof useAppState> | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return <AppStateContext.Provider value={state}>{children}</AppStateContext.Provider>;
}

export function useAppContext() {
  const state = useContext(AppStateContext);
  if (!state) throw new Error("useAppContext must be used within AppStateProvider.");
  return state;
}
