import { alpha, createTheme } from "@mui/material/styles";
import { darkTheme } from "./darkTheme";
import { getThemePreset, ThemePreset, ThemePresetId } from "./themePresets";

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

export function createAppTheme(id: ThemePresetId) {
  const preset = getThemePreset(id);

  return createTheme(darkTheme, {
    palette: {
      mode: "dark",
      primary: { main: preset.primary, contrastText: preset.background },
      secondary: { main: preset.secondary },
      success: { main: preset.success },
      warning: { main: preset.warning },
      error: { main: preset.error },
      info: { main: preset.secondary },
      background: { default: preset.background, paper: preset.surface },
      text: { primary: preset.text, secondary: preset.textMuted },
      divider: preset.border,
    },
    app: {
      preset,
      pageGradient: `radial-gradient(circle at 8% 0%, ${alpha(preset.primary, 0.18)}, transparent 34%), radial-gradient(circle at 82% 10%, ${alpha(preset.secondary, 0.15)}, transparent 30%), linear-gradient(180deg, ${preset.backgroundAlt} 0%, ${preset.background} 44%)`,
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
      MuiCssBaseline: { styleOverrides: { body: { background: preset.background } } },
      MuiCard: {
        styleOverrides: {
          root: { borderColor: preset.border, "&:hover": { borderColor: alpha(preset.primary, 0.45) } },
        },
      },
      MuiPaper: {
        styleOverrides: {
          outlined: { borderColor: preset.border },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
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
              "& fieldset": { borderColor: preset.border },
              "&:hover fieldset": { borderColor: alpha(preset.primary, 0.65) },
              "&.Mui-focused fieldset": { borderColor: preset.primary },
            },
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: { "& .MuiTableCell-head": { backgroundColor: preset.surfaceMuted, borderColor: preset.border } },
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
