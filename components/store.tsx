"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { loadCloudState, saveCloudState } from "@/lib/cloud-storage";
import { initialState, reduce, type Action } from "@/lib/reducer";
import type { AppState } from "@/lib/types";

interface StoreValue {
  state: AppState;
  ready: boolean;
  warning?: string;
  syncing: boolean;
  dispatch: (action: Action) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { ready: authReady, user } = useAuth();
  const [state, setState] = useState<AppState>(() => initialState());
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState<string | undefined>();
  const [syncing, setSyncing] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const skipNextSave = useRef(true);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!authReady) return;
    if (!userId) {
      setState(initialState());
      setReady(false);
      setWarning(undefined);
      return;
    }

    let cancelled = false;
    setReady(false);
    skipNextSave.current = true;

    void loadCloudState()
      .then((loaded) => {
        if (cancelled) return;
        setState(loaded.state);
        setWarning(loaded.warning);
        setReady(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "网络请求失败";
        setState(initialState());
        setWarning(`读取云端数据失败：${message}`);
        setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, userId]);

  const dispatch = useCallback((action: Action) => {
    setState((current) => reduce(current, action, new Date().toISOString()));
  }, []);

  useEffect(() => {
    if (!ready || !userId) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }

    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      setSyncing(true);
      void saveCloudState(state).then((result) => {
        setSyncing(false);
        if (!result.ok) setWarning(result.error);
      });
    }, 700);

    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [ready, state, userId]);

  useEffect(() => {
    if (!ready || state.active?.status !== "running") return;
    const timer = window.setInterval(() => dispatch({ type: "touch" }), 20000);
    return () => window.clearInterval(timer);
  }, [dispatch, ready, state.active?.status]);

  const value = useMemo(
    () => ({ state, ready, warning, syncing, dispatch }),
    [state, ready, warning, syncing, dispatch],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("训练数据还没有准备好");
  return value;
}
