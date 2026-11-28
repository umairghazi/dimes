import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ThemePresetId } from "@/styles/theme/themePresets";

export type FontPreference = "theme" | "system" | "inter" | "space";
export type AppearanceMode = "theme" | "light" | "dark";

interface ThemeState {
  mode: "light" | "dark";
  themeId: ThemePresetId;
  font: FontPreference;
  appearanceMode: AppearanceMode;
  setAppearanceMode: (mode: AppearanceMode) => void;
  setFont: (font: FontPreference) => void;
  toggleTheme: () => void;
  setTheme: (mode: "light" | "dark") => void;
  setThemeId: (themeId: ThemePresetId) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: "dark",
      themeId: "ember",
      font: "theme",
      appearanceMode: "theme",
      setAppearanceMode: (appearanceMode) => set({ appearanceMode }),
      setFont: (font) => set({ font }),
      toggleTheme: () => set((s) => ({ mode: s.mode === "light" ? "dark" : "light" })),
      setTheme: (mode) => set({ mode }),
      setThemeId: (themeId) => set({ themeId }),
    }),
    { name: "theme-storage" },
  ),
);
