import { useState } from "react";
import { Box, Button, Tooltip, Typography } from "@mui/material";
import { beginActivity } from "@/store/activityStore";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import DateRangeOutlinedIcon from "@mui/icons-material/DateRangeOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase/client";
import { useAuthStore } from "@/store/authStore";
import { ThemePicker } from "./ThemePicker";

export function AppShell() {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const user = useAuthStore((state) => state.user);
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    const finish = beginActivity();
    try {
    await supabase.auth.signOut();
    clearAuth();
    navigate("/login", { replace: true });
    } finally {
      finish();
      setSigningOut(false);
    }
  };

  const navItems = [
    { label: "Overview", path: "/", icon: AnalyticsOutlinedIcon },
    { label: "Ledger", path: "/ledger", icon: ReceiptLongOutlinedIcon },
    { label: "Year", path: "/year", icon: BarChartOutlinedIcon },
    { label: "Range", path: "/range", icon: DateRangeOutlinedIcon },
    { label: "Import", path: "/import", icon: UploadFileOutlinedIcon },
    { label: "Categories", path: "/categories", icon: SellOutlinedIcon },
  ];

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "background.default",
        backgroundImage: (theme) => theme.app?.pageGradient ?? "none",
      }}
    >
      <Box
        component="header"
        sx={{
          position: "sticky",
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar,
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: (theme) => theme.app?.headerBackground ?? theme.palette.background.default,
          backdropFilter: "blur(22px) saturate(130%)",
          WebkitBackdropFilter: "blur(22px) saturate(130%)",
        }}
      >
        <Box
          sx={{
            maxWidth: 1680,
            mx: "auto",
            px: { xs: 1.5, md: 3 },
            py: 1.25,
            display: "grid",
            gridTemplateColumns: { xs: "1fr auto", md: "auto 1fr auto" },
            alignItems: "center",
            gap: { xs: 1, md: 3 },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                display: "grid",
                placeItems: "center",
                borderRadius: 1,
                bgcolor: "primary.main",
                color: "primary.contrastText",
                fontWeight: 900,
                boxShadow: (theme) => `0 0 0 3px ${theme.palette.primary.main}2e, 0 12px 28px ${theme.palette.primary.main}3d`,
              }}
            >
              D
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" sx={{ lineHeight: 1, fontWeight: 900 }}>
                Dimes
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
                Personal finance workspace
              </Typography>
            </Box>
          </Box>

          <Box
            component="nav"
            sx={{
              gridColumn: { xs: "1 / -1", md: "auto" },
              gridRow: { xs: 2, md: "auto" },
              display: "flex",
              alignItems: "center",
              justifyContent: { xs: "stretch", md: "center" },
              gap: 0.75,
              minWidth: 0,
              overflowX: "auto",
            }}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.path}
                  component={NavLink}
                  to={item.path}
                  end={item.path === "/"}
                  startIcon={<Icon fontSize="small" />}
                  sx={{
                    flex: { xs: "1 0 auto", md: "0 0 auto" },
                    minHeight: 40,
                    px: { xs: 1.25, md: 1.75 },
                    color: "text.secondary",
                    borderColor: "transparent",
                    bgcolor: "rgba(255,255,255,0.04)",
                    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.04)",
                    "&:hover": {
                      bgcolor: "rgba(255,255,255,0.08)",
                      borderColor: "rgba(255,255,255,0.08)",
                    },
                    "&.active": {
                      bgcolor: "secondary.main",
                      color: "#ffffff",
                      borderColor: "rgba(255,255,255,0.08)",
                      boxShadow: (theme) => `0 16px 34px ${theme.palette.secondary.main}47`,
                      "& .MuiButton-startIcon": {
                        color: "#ffffff",
                      },
                    },
                  }}
                  variant="outlined"
                >
                  {item.label}
                </Button>
              );
            })}
          </Box>

          <Box sx={{ justifySelf: "end", display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            {user?.email && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  display: { xs: "none", lg: "block" },
                  maxWidth: 220,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {user.email}
              </Typography>
            )}
            <ThemePicker />
            <Tooltip title="Sign out">
              <Button
                variant="outlined"
                color="inherit"
                size="small"
                startIcon={<LogoutOutlinedIcon fontSize="small" />}
                onClick={() => void signOut()}
                loading={signingOut}
                sx={{
                  minHeight: 38,
                  color: "#f7f8fc",
                  borderColor: "rgba(255,255,255,0.12)",
                  bgcolor: "rgba(255,255,255,0.05)",
                  "&:hover": {
                    borderColor: "primary.main",
                    bgcolor: (theme) => `${theme.palette.primary.main}1f`,
                  },
                }}
              >
                Logout
              </Button>
            </Tooltip>
          </Box>
        </Box>
      </Box>

      <Box
        component="main"
        sx={{
          width: "100%",
          maxWidth: 1680,
          mx: "auto",
          px: { xs: 1.5, md: 3 },
          py: { xs: 2, md: 3 },
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
