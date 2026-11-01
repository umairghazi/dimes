import { SxProps, Theme } from "@mui/material/styles";

export const financeSurfaces = {
  panel: {
    borderRadius: 1,
    borderColor: "divider",
    bgcolor: (theme: Theme) => theme.app?.panelBackground ?? theme.palette.background.paper,
    boxShadow: "0 20px 60px rgba(0,0,0,0.28)",
  },
  panelMuted: {
    borderRadius: 1,
    borderColor: "divider",
    bgcolor: "background.paper",
  },
  hero: {
    borderRadius: 1,
    borderColor: "divider",
    bgcolor: "background.paper",
    backgroundImage: (theme: Theme) => theme.app?.heroGradient ?? "none",
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: 0.5,
    px: 1,
    py: 0.5,
    border: "1px solid",
    borderColor: "divider",
    borderRadius: 1,
    bgcolor: (theme: Theme) => theme.app?.toolbarBackground ?? theme.palette.background.paper,
  },
} satisfies Record<string, SxProps<Theme>>;

