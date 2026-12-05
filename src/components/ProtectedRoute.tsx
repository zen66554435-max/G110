
import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

export default function ProtectedRoute() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    const client = getSupabase();

    client.auth.getSession().then(({ data }) => {
      setAuthenticated(Boolean(data.session));
      setLoading(false);
    });

    const {
      data: { subscription }
    } = client.auth.onAuthStateChange((_event, session) => {
      setAuthenticated(Boolean(session));
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return <div className="loading-screen">ZERO DAY...</div>;
  }

  return authenticated
    ? <Outlet />
    : <Navigate to="/login" replace />;
}
