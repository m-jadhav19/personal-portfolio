"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ResumeMode = "classic" | "ascii";

type ResumeModeContextValue = {
  mode: ResumeMode;
  setMode: (mode: ResumeMode) => void;
  toggleMode: () => void;
};

const STORAGE_KEY = "resume-mode";

const ResumeModeContext = createContext<ResumeModeContextValue | null>(null);

export function ResumeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ResumeMode>("ascii");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "classic" || stored === "ascii") setModeState(stored);
  }, []);

  const setMode = useCallback((next: ResumeMode) => {
    setModeState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((current) => {
      const next = current === "ascii" ? "classic" : "ascii";
      window.localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ mode, setMode, toggleMode }),
    [mode, setMode, toggleMode],
  );

  return (
    <ResumeModeContext.Provider value={value}>{children}</ResumeModeContext.Provider>
  );
}

export function useResumeMode() {
  return useContext(ResumeModeContext);
}
