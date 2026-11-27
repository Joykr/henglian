"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { initialState, reduce, type Action } from "@/lib/reducer";
import { loadState, saveState } from "@/lib/storage";
import type { AppState } from "@/lib/types";

interface StoreValue {
  state: AppState;
  ready: boolean;
  warning?: string;
  dispatch: (action: Action) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => initialState());
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState<string | undefined>();

  useEffect(() => {
    const loaded = loadState();
    setState(loaded.state);
    setWarning(loaded.warning);
    setReady(true);
  }, []);

  const dispatch = useCallback((action: Action) => {
    setState((current) => reduce(current, action, new Date().toISOString()));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const result = saveState(state);
    if (!result.ok) setWarning(result.error);
  }, [ready, state]);

  useEffect(() => {
    if (!ready || state.active?.status !== "running") return;
    const timer = window.setInterval(() => dispatch({ type: "touch" }), 20000);
    return () => window.clearInterval(timer);
  }, [dispatch, ready, state.active?.status]);

  const value = useMemo(() => ({ state, ready, warning, dispatch }), [state, ready, warning, dispatch]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("训练数据还没有准备好");
  return value;
}
