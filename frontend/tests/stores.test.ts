import { act } from "@testing-library/react";
import { beginActivity, useActivityStore } from "@/store/activityStore";
import { useAuthStore } from "@/store/authStore";
import { isCurrentMonthYear, useMonthStore } from "@/store/monthStore";
import { useThemeStore } from "@/store/themeStore";
import { Session } from "@supabase/supabase-js";

describe("frontend stores", () => {
  beforeEach(() => {
    useActivityStore.setState({ pending: 0 });
    useAuthStore.setState({ user: null, session: null, initialized: false });
    useMonthStore.setState({ month: "2026-09" });
    useThemeStore.setState({ mode: "dark", themeId: "ember" });
  });

  it("tracks concurrent activity and makes finish callbacks idempotent", () => {
    const finishFirst = beginActivity();
    const finishSecond = beginActivity();
    expect(useActivityStore.getState().pending).toBe(2);
    finishFirst();
    finishFirst();
    expect(useActivityStore.getState().pending).toBe(1);
    finishSecond();
    expect(useActivityStore.getState().pending).toBe(0);
  });

  it("moves between months across year boundaries", () => {
    act(() => useMonthStore.getState().prevMonth());
    expect(useMonthStore.getState().month).toBe("2026-08");
    act(() => useMonthStore.getState().setMonth("2026-12"));
    act(() => useMonthStore.getState().nextMonth());
    expect(useMonthStore.getState().month).toBe("2027-01");
  });

  it("recognizes the current month", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 29));
    expect(isCurrentMonthYear("2026-09")).toBe(true);
    expect(isCurrentMonthYear("2026-08")).toBe(false);
    vi.useRealTimers();
  });

  it("sets, clears, and reports auth sessions", () => {
    const session = { access_token: "token", user: { id: "user-1" } } as Session;
    act(() => useAuthStore.getState().setSession(session));
    expect(useAuthStore.getState().user?.id).toBe("user-1");
    expect(useAuthStore.getState().isAuthenticated()).toBe(true);
    act(() => useAuthStore.getState().setInitialized(true));
    expect(useAuthStore.getState().initialized).toBe(true);
    act(() => useAuthStore.getState().clearAuth());
    expect(useAuthStore.getState().isAuthenticated()).toBe(false);
  });

  it("toggles and explicitly sets the theme", () => {
    act(() => useThemeStore.getState().toggleTheme());
    expect(useThemeStore.getState().mode).toBe("light");
    act(() => useThemeStore.getState().setTheme("dark"));
    expect(useThemeStore.getState().mode).toBe("dark");
    act(() => useThemeStore.getState().setThemeId("blurple"));
    expect(useThemeStore.getState().themeId).toBe("blurple");
  });
});
