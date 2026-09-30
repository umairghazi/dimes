import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Session } from "@supabase/supabase-js";
import { ProtectedRoute } from "@/router/ProtectedRoute";
import { useAuthStore } from "@/store/authStore";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  supabase: { auth: { getSession: auth.getSession, onAuthStateChange: auth.onAuthStateChange } },
}));

function session(id = "user-1") {
  return { access_token: "token", user: { id } } as Session;
}

function renderRoute() {
  return render(
    <MemoryRouter initialEntries={["/private"]}>
      <Routes>
        <Route path="/login" element={<div>Login page</div>} />
        <Route path="/private" element={<ProtectedRoute><div>Private content</div></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: null, session: null, initialized: false });
    auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: auth.unsubscribe } } });
  });

  it("waits for Supabase and renders authenticated content", async () => {
    auth.getSession.mockResolvedValue({ data: { session: session() } });
    renderRoute();
    expect(screen.queryByText("Private content")).not.toBeInTheDocument();
    expect(await screen.findByText("Private content")).toBeVisible();
    expect(useAuthStore.getState().initialized).toBe(true);
  });

  it("redirects unauthenticated users to login", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    renderRoute();
    expect(await screen.findByText("Login page")).toBeVisible();
  });

  it("reacts to auth changes and unsubscribes on unmount", async () => {
    let listener: (_event: string, nextSession: Session | null) => void = () => undefined;
    auth.onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: auth.unsubscribe } } };
    });
    auth.getSession.mockResolvedValue({ data: { session: null } });
    const view = renderRoute();
    await screen.findByText("Login page");
    listener("SIGNED_IN", session("user-2"));
    await waitFor(() => expect(useAuthStore.getState().user?.id).toBe("user-2"));
    view.unmount();
    expect(auth.unsubscribe).toHaveBeenCalledOnce();
  });
});
