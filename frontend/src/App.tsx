import { ThemeProvider, CssBaseline } from "@mui/material";
import { useThemeStore } from "@/store/themeStore";
import { AppRouter } from "@/router/AppRouter";
import { createAppTheme } from "@/styles/theme/createAppTheme";
import { useMemo } from "react";

export default function App() {
  const themeId = useThemeStore((state) => state.themeId);
  const theme = useMemo(() => createAppTheme(themeId), [themeId]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppRouter />
    </ThemeProvider>
  );
}
