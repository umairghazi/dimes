import { ThemeProvider, CssBaseline } from "@mui/material";
import { useThemeStore } from "@/store/themeStore";
import { AppRouter } from "@/router/AppRouter";
import { createAppTheme } from "@/styles/theme/createAppTheme";
import { useMemo } from "react";

export default function App() {
  const themeId = useThemeStore((state) => state.themeId);
  const font = useThemeStore((state) => state.font);
  const mode = useThemeStore((state) => state.appearanceMode);
  const theme = useMemo(() => createAppTheme(themeId, font, mode), [themeId, font, mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppRouter />
    </ThemeProvider>
  );
}
