import { alpha, createTheme, darken, getContrastRatio, lighten } from "@mui/material/styles";
import { darkTheme } from "./darkTheme";
import { getThemePreset, ThemePreset, ThemePresetId } from "./themePresets";
import type { AppearanceMode, FontPreference } from "@/store/themeStore";

export interface AppThemeTokens {
  preset: ThemePreset;
  pageGradient: string;
  heroGradient: string;
  warmHeroGradient: string;
  headerBackground: string;
  panelBackground: string;
  toolbarBackground: string;
  chartColors: string[];
}

declare module "@mui/material/styles" {
  interface Theme {
    app: AppThemeTokens;
  }

  interface ThemeOptions {
    app?: AppThemeTokens;
  }
}

export function createAppTheme(id: ThemePresetId, font: FontPreference = "theme", mode: AppearanceMode = "theme") {
  const forest = id === "forest";
  const light = mode === "theme" ? forest : mode === "light";
  const base = getThemePreset(id);
  const accent = (color: string) => {
    for (let step = 0; step <= 10; step++) {
      const adjusted = light ? darken(color, step / 10) : lighten(color, step / 10);
      if (getContrastRatio(adjusted, light ? "#ffffff" : "#1b2420") >= 4.5) return adjusted;
    }
    return light ? "#000000" : "#ffffff";
  };
  const preset = light === forest ? base : {
    ...base,
    ...(light ? {
      background: "#f6f7f8", backgroundAlt: "#edf0f2", surface: "#ffffff",
      surfaceMuted: "#edf0f2", border: "#d7dde1", text: "#182127", textMuted: "#4e5b64",
    } : {
      background: "#111713", backgroundAlt: "#151e19", surface: "#1b2420",
      surfaceMuted: "#25312b", border: "#3b4b42", text: "#edf4ef", textMuted: "#b6c6bc",
    }),
    primary: accent(base.primary), secondary: accent(base.secondary), success: accent(base.success),
    warning: accent(base.warning), error: accent(base.error), chartColors: base.chartColors.map(accent),
  };
  const inter = 'Inter, system-ui, sans-serif';
  const space = '"Space Grotesk", system-ui, sans-serif';
  const customFont = forest || font !== "theme";
  const bodyFont = font === "space" ? space : font === "system" ? "system-ui, sans-serif" : inter;
  const heading = { fontFamily: forest && font === "theme" ? space : bodyFont, ...(forest ? { fontWeight: 600 } : {}) };
  const lightPalette = light ? createTheme({ palette: { mode: "light" } }).palette : undefined;

  return createTheme(darkTheme, {
    palette: {
      ...lightPalette,
      mode: light ? "light" : "dark",
      primary: { main: preset.primary, light: lighten(preset.primary, 0.15), dark: darken(preset.primary, 0.15), contrastText: light ? "#fff" : preset.background },
      secondary: { main: preset.secondary },
      success: { main: preset.success },
      warning: { main: preset.warning },
      error: { main: preset.error },
      info: { main: preset.secondary },
      background: { default: preset.background, paper: preset.surface },
      text: { primary: preset.text, secondary: preset.textMuted },
      divider: preset.border,
    },
    ...(customFont ? { typography: { fontFamily: bodyFont, h1: heading, h2: heading, h3: heading, h4: heading, h5: heading, h6: heading } } : {}),
    app: {
      preset,
      pageGradient: light ? "none" : `radial-gradient(circle at 8% 0%, ${alpha(preset.primary, 0.18)}, transparent 34%), radial-gradient(circle at 82% 10%, ${alpha(preset.secondary, 0.15)}, transparent 30%), linear-gradient(180deg, ${preset.backgroundAlt} 0%, ${preset.background} 44%)`,
      heroGradient: `linear-gradient(135deg, ${alpha(preset.secondary, 0.17)}, ${alpha(preset.primary, 0.12)} 48%, ${alpha(preset.text, 0.03)})`,
      warmHeroGradient: `linear-gradient(135deg, ${alpha(preset.primary, 0.2)}, ${alpha(preset.secondary, 0.13)} 48%, ${alpha(preset.text, 0.03)})`,
      headerBackground: alpha(preset.background, 0.9),
      panelBackground: alpha(preset.surface, 0.94),
      toolbarBackground: alpha(preset.background, 0.55),
      chartColors: preset.chartColors,
    },
    components: {
      MuiButtonBase: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            "&.Mui-focusVisible": {
              outline: `2px solid ${preset.primary}`,
              outlineOffset: -2,
            },
          },
        },
      },
      MuiCssBaseline: { styleOverrides: { body: { background: preset.background, ...(customFont ? { fontFamily: bodyFont } : {}) } } },
      MuiInput: { styleOverrides: { root: { color: preset.text, "&:after": { borderBottomColor: preset.primary } } } },
      MuiCard: {
        styleOverrides: {
          root: { borderColor: preset.border, "&:hover": { borderColor: alpha(preset.primary, 0.45) } },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none" },
          outlined: { borderColor: preset.border, boxShadow: "none" },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 6, textTransform: "none", fontWeight: 650, letterSpacing: 0, transition: "background-color 120ms, border-color 120ms, color 120ms", "@media (prefers-reduced-motion: reduce)": { transition: "none" } },
          outlined: {
            borderColor: preset.border,
            "&:hover": { borderColor: preset.primary, backgroundColor: alpha(preset.primary, 0.1) },
          },
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: {
            "& .MuiOutlinedInput-root": {
              borderRadius: 6,
              backgroundColor: preset.surface,
              "& fieldset": { borderColor: preset.border },
              "&:hover fieldset": { borderColor: alpha(preset.primary, 0.65) },
              "&.Mui-focused": { outline: `2px solid ${alpha(preset.primary, 0.35)}`, outlineOffset: 1 },
              "&.Mui-focused fieldset": { borderColor: preset.primary, borderWidth: 1 },
            },
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: { "& .MuiTableCell-head": { color: preset.textMuted, backgroundColor: preset.surfaceMuted, borderColor: preset.border } },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            "&:hover td": { backgroundColor: alpha(preset.primary, 0.07) },
            "& .MuiTableCell-body": { borderColor: preset.border },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderColor: preset.border },
          colorPrimary: { backgroundColor: alpha(preset.primary, 0.12), color: preset.primary, borderColor: alpha(preset.primary, 0.3) },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            "&.Mui-selected": {
              backgroundColor: alpha(preset.primary, 0.14),
              color: preset.primary,
              "& .MuiListItemIcon-root": { color: preset.primary },
            },
          },
        },
      },
    },
  });
}
