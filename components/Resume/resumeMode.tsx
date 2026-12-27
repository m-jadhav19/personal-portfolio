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

function readStoredMode(): ResumeMode | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === "classic" || stored === "ascii" ? stored : null;
  } catch {
    return null;
  }
}

function writeStoredMode(mode: ResumeMode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage is blocked: the choice lasts for this visit.
  }
}

const ResumeModeContext = createContext<ResumeModeContextValue | null>(null);

export function ResumeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ResumeMode>("ascii");

  useEffect(() => {
    const stored = readStoredMode();
    if (stored) setModeState(stored);
  }, []);

  const setMode = useCallback((next: ResumeMode) => {
    setModeState(next);
    writeStoredMode(next);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === "ascii" ? "classic" : "ascii");
  }, [mode, setMode]);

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
