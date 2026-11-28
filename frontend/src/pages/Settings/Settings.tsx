import { useState } from "react";
import { Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import { useThemeStore, type AppearanceMode, type FontPreference } from "@/store/themeStore";
import { themePresetIds, themePresets, type ThemePresetId } from "@/styles/theme/themePresets";
import { loadVisibleSummaryWidgets, summaryWidgetOptions, summaryWidgetStorageKey } from "@/store/overviewWidgets";

export function Settings() {
  const { themeId, font, appearanceMode, setThemeId, setFont, setAppearanceMode } = useThemeStore();
  const [widgets, setWidgets] = useState(loadVisibleSummaryWidgets);

  return (
    <Stack spacing={3} sx={{ maxWidth: 760 }}>
      <Typography component="h1" variant="h4">Settings</Typography>
      <Stack component="section" spacing={2} sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
        <Typography component="h2" variant="h5">Appearance</Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField select fullWidth size="small" label="Theme" value={themeId} onChange={(e) => setThemeId(e.target.value as ThemePresetId)}>
            {themePresetIds.map((id) => (
              <MenuItem key={id} value={id}>
                <Box component="span" sx={{ display: "inline-block", width: 12, height: 12, mr: 1, borderRadius: 0.5, bgcolor: themePresets[id].primary }} />
                {themePresets[id].name}
              </MenuItem>
            ))}
          </TextField>
          <TextField select fullWidth size="small" label="Mode" value={appearanceMode} onChange={(e) => setAppearanceMode(e.target.value as AppearanceMode)}>
            <MenuItem value="theme">Theme default</MenuItem>
            <MenuItem value="light">Light</MenuItem>
            <MenuItem value="dark">Dark</MenuItem>
          </TextField>
          <TextField select fullWidth size="small" label="Font" value={font} onChange={(e) => setFont(e.target.value as FontPreference)}>
            <MenuItem value="theme">Theme default</MenuItem>
            <MenuItem value="system">System</MenuItem>
            <MenuItem value="inter">Inter</MenuItem>
            <MenuItem value="space">Space Grotesk</MenuItem>
          </TextField>
        </Stack>
      </Stack>
      <Box component="section" sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
        <Typography component="h2" variant="h5">Overview widgets</Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, mt: 1 }}>
          {summaryWidgetOptions.map(({ id, label }) => (
            <FormControlLabel key={id} label={label} control={
              <Checkbox checked={widgets.has(id)} disabled={widgets.size === 1 && widgets.has(id)}
                onChange={(_, checked) => {
                  const next = new Set(widgets);
                  if (checked) next.add(id);
                  else next.delete(id);
                  window.localStorage.setItem(summaryWidgetStorageKey, JSON.stringify([...next]));
                  setWidgets(next);
                }} />
            } />
          ))}
        </Box>
      </Box>
      <Stack component="section" spacing={1} sx={{ borderTop: 1, borderColor: "divider", pt: 2, alignItems: "flex-start" }}>
        <Typography component="h2" variant="h5">Data</Typography>
        <Button component={Link} to="/categories">Manage categories</Button>
        <Button component={Link} to="/import">Import transactions</Button>
      </Stack>
    </Stack>
  );
}
