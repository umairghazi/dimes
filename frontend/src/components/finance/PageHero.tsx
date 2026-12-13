import { Box, Paper, Typography } from "@mui/material";
import { ReactNode } from "react";
import { financeSurfaces } from "./financeStyles";

interface PageHeroProps {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  variant?: "default" | "warm" | "plain";
}

export function PageHero({ eyebrow, title, description, actions, variant = "default" }: PageHeroProps) {
  return (
    <Paper
      variant="outlined"
      sx={{
        ...financeSurfaces.hero,
        p: variant === "plain" ? 0 : { xs: 2, md: 3 },
        mb: 2,
        ...(variant === "plain" && { border: 0, bgcolor: "transparent", boxShadow: "none" }),
        backgroundImage: (theme) => variant === "plain" ? "none" : variant === "warm"
          ? theme.app?.warmHeroGradient ?? "none"
          : theme.app?.heroGradient ?? "none",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant={variant === "plain" ? "subtitle2" : "overline"} color={variant === "plain" ? "text.secondary" : "primary.main"} sx={{ fontWeight: variant === "plain" ? 600 : 900 }}>
            {eyebrow}
          </Typography>
          <Typography component="h1" variant={variant === "plain" ? "h4" : "h1"} sx={{ fontWeight: variant === "plain" ? 650 : 900 }}>
            {title}
          </Typography>
          {description && (
            <Typography variant="body1" color="text.secondary" sx={{ mt: 1, maxWidth: 720 }}>
              {description}
            </Typography>
          )}
        </Box>
        {actions}
      </Box>
    </Paper>
  );
}

