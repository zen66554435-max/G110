import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

export default function ProtectedRoute() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let alive = true;
    const client = getSupabase();

    // Read the current session once when the protected route mounts.
    // Routine token refreshes must not update the route while a file picker
    // or another external activity temporarily takes focus.
    void client.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        setAuthenticated(false);
      } else {
        setAuthenticated(Boolean(data.session));
      }
      setLoading(false);
    });

    const {
      data: { subscription }
    } = client.auth.onAuthStateChange((event, session) => {
      if (!alive) return;

      // Only actual sign-in/sign-out transitions affect route access.
      // Ignore INITIAL_SESSION, TOKEN_REFRESHED and USER_UPDATED events.
      if (event === "SIGNED_OUT") {
        setAuthenticated(false);
        setLoading(false);
      } else if (event === "SIGNED_IN" && session) {
        setAuthenticated(true);
        setLoading(false);
      }
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <div className="loading-screen">ZERO DAY...</div>;
  }

  return authenticated
    ? <Outlet />
    : <Navigate to="/login" replace />;
}
