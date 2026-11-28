export const themePresetIds = ["forest", "ember", "blurple", "volt", "rose", "mono"] as const;

export type ThemePresetId = (typeof themePresetIds)[number];

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  description: string;
  primary: string;
  secondary: string;
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  success: string;
  warning: string;
  error: string;
  chartColors: string[];
}

export const themePresets: Record<ThemePresetId, ThemePreset> = {
  forest: {
    id: "forest",
    name: "Forest",
    description: "Soft white and forest green",
    primary: "#1f6b4f",
    secondary: "#405d85",
    background: "#faf9f5",
    backgroundAlt: "#f3f4ef",
    surface: "#ffffff",
    surfaceMuted: "#edf1ed",
    border: "#d6ded8",
    text: "#19241e",
    textMuted: "#505e56",
    success: "#216748",
    warning: "#855516",
    error: "#a43f2c",
    chartColors: ["#1f6b4f", "#405d85", "#a55334", "#73589b", "#8a641e", "#397879"],
  },
  ember: {
    id: "ember",
    name: "Ember",
    description: "Hot orange and electric indigo",
    primary: "#ff6b2c",
    secondary: "#6674ff",
    background: "#0f1117",
    backgroundAlt: "#151822",
    surface: "#20232d",
    surfaceMuted: "#292d39",
    border: "#373c4b",
    text: "#f7f8fc",
    textMuted: "#b5bbcb",
    success: "#29cc7a",
    warning: "#f0b232",
    error: "#ff5c6c",
    chartColors: ["#ff6b2c", "#6674ff", "#29cc7a", "#f0b232", "#35c2ff", "#ff5c6c", "#8bdf7a", "#c084fc", "#f472b6", "#94a3b8"],
  },
  blurple: {
    id: "blurple",
    name: "Blurple",
    description: "Discord-inspired violet and cyan",
    primary: "#7c5cff",
    secondary: "#22d3ee",
    background: "#101017",
    backgroundAlt: "#171724",
    surface: "#20202d",
    surfaceMuted: "#2a293a",
    border: "#3c3950",
    text: "#faf9ff",
    textMuted: "#bcb8d0",
    success: "#33d69f",
    warning: "#ffcc66",
    error: "#ff6685",
    chartColors: ["#7c5cff", "#22d3ee", "#33d69f", "#ffcc66", "#ff6685", "#a78bfa", "#38bdf8", "#fb7185", "#84cc16", "#c4b5fd"],
  },
  volt: {
    id: "volt",
    name: "Volt",
    description: "Acid lime and bright cyan",
    primary: "#b7f52a",
    secondary: "#20d9d2",
    background: "#0b100f",
    backgroundAlt: "#101817",
    surface: "#192220",
    surfaceMuted: "#222e2b",
    border: "#34423e",
    text: "#f4fff9",
    textMuted: "#abc1b8",
    success: "#32e58c",
    warning: "#ffd34e",
    error: "#ff667a",
    chartColors: ["#b7f52a", "#20d9d2", "#32e58c", "#ffd34e", "#4aa8ff", "#ff667a", "#a78bfa", "#fb923c", "#f472b6", "#94a3b8"],
  },
  rose: {
    id: "rose",
    name: "Afterglow",
    description: "Magenta, coral, and deep plum",
    primary: "#ff4f9a",
    secondary: "#ff7a59",
    background: "#120d14",
    backgroundAlt: "#1b111d",
    surface: "#271b29",
    surfaceMuted: "#332236",
    border: "#493149",
    text: "#fff7fc",
    textMuted: "#ceb6c8",
    success: "#3ddc97",
    warning: "#ffc857",
    error: "#ff596d",
    chartColors: ["#ff4f9a", "#ff7a59", "#a78bfa", "#3ddc97", "#38bdf8", "#ffc857", "#fb7185", "#c084fc", "#2dd4bf", "#a8a3b3"],
  },
  mono: {
    id: "mono",
    name: "Signal",
    description: "Graphite with a sharp blue signal",
    primary: "#f5f7fa",
    secondary: "#3694ff",
    background: "#0b0c0f",
    backgroundAlt: "#111318",
    surface: "#1a1d23",
    surfaceMuted: "#242830",
    border: "#373c47",
    text: "#f5f7fa",
    textMuted: "#aeb5c1",
    success: "#36d98d",
    warning: "#f4c95d",
    error: "#ff6073",
    chartColors: ["#f5f7fa", "#3694ff", "#36d98d", "#f4c95d", "#ff6073", "#8b9db5", "#60a5fa", "#cbd5e1", "#a78bfa", "#2dd4bf"],
  },
};

export function getThemePreset(id: ThemePresetId): ThemePreset {
  return themePresets[id] ?? themePresets.ember;
}
