import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ThemePresetId } from "@/styles/theme/themePresets";

interface ThemeState {
  mode: "light" | "dark";
  themeId: ThemePresetId;
  toggleTheme: () => void;
  setTheme: (mode: "light" | "dark") => void;
  setThemeId: (themeId: ThemePresetId) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: "dark",
      themeId: "ember",
      toggleTheme: () => set((s) => ({ mode: s.mode === "light" ? "dark" : "light" })),
      setTheme: (mode) => set({ mode }),
      setThemeId: (themeId) => set({ themeId }),
    }),
    { name: "theme-storage" },
  ),
);
