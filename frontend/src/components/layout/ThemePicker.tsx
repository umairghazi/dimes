import { useState } from "react";
import { Box, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import { useThemeStore } from "@/store/themeStore";
import { themePresetIds, themePresets } from "@/styles/theme/themePresets";

export function ThemePicker() {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const themeId = useThemeStore((state) => state.themeId);
  const setThemeId = useThemeStore((state) => state.setThemeId);

  return (
    <>
      <Tooltip title="Personalize theme">
        <IconButton
          aria-label="Personalize color theme"
          aria-haspopup="menu"
          aria-expanded={Boolean(anchorEl)}
          onClick={(event) => setAnchorEl(event.currentTarget)}
          sx={(theme) => ({
            width: 38,
            height: 38,
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "rgba(255,255,255,0.05)",
            color: themeId === "ember" ? "text.primary" : "primary.main",
            "&:hover": { bgcolor: `${theme.palette.primary.main}18`, borderColor: "primary.main" },
          })}
        >
          <PaletteOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        slotProps={{
          paper: {
            sx: { width: 320, mt: 1, p: 1, border: "1px solid", borderColor: "divider", boxShadow: "0 24px 70px rgba(0,0,0,0.45)" },
          },
        }}
      >
        <Box sx={{ px: 1.25, pt: 0.75, pb: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 900 }}>Color theme</Typography>
          <Typography variant="caption" color="text.secondary">Make Dimes feel like yours.</Typography>
        </Box>
        {themePresetIds.map((id) => {
          const preset = themePresets[id];
          const selected = id === themeId;
          return (
            <MenuItem
              key={id}
              selected={selected}
              onClick={() => {
                setThemeId(id);
                setAnchorEl(null);
              }}
              sx={{ display: "grid", gridTemplateColumns: "58px 1fr 24px", gap: 1.25, py: 1.1, borderRadius: 1 }}
            >
              <Box sx={{ display: "flex", alignItems: "center" }}>
                {[preset.primary, preset.secondary, preset.surfaceMuted].map((color, index) => (
                  <Box
                    key={color}
                    sx={{
                      width: 24,
                      height: 24,
                      ml: index === 0 ? 0 : -0.75,
                      borderRadius: "50%",
                      bgcolor: color,
                      border: "2px solid",
                      borderColor: "background.paper",
                    }}
                  />
                ))}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 800 }}>{preset.name}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap>{preset.description}</Typography>
              </Box>
              {selected && <CheckRoundedIcon color="primary" fontSize="small" />}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}
