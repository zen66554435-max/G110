import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

type GuardState = "loading" | "ok" | "no" | "retry";

export default function ProtectedRoute() {
  const [state, setState] = useState<GuardState>("loading");
  const requestId = useRef(0);

  const verify = useCallback(async () => {
    const client = getSupabase();
    const current = ++requestId.current;
    setState("loading");

    try {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;

      const session = sessionData.session;
      if (!session) {
        if (current === requestId.current) setState("no");
        return;
      }

      const { data, error } = await client
        .from("profiles")
        .select("status")
        .eq("id", session.user.id)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        if (current === requestId.current) setState("retry");
        return;
      }

      if (data.status !== "active") {
        if (current === requestId.current) setState("no");
        await client.auth.signOut();
        return;
      }

      if (current === requestId.current) setState("ok");
    } catch (error) {
      console.error("ZERO DAY initial access verification failed:", error);
      // A temporary profile/network error must never erase a valid login session.
      if (current === requestId.current) setState("retry");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const client = getSupabase();

    // Verify access once when the protected area is first mounted.
    // Do not re-run this check on TOKEN_REFRESHED, INITIAL_SESSION,
    // focus, visibilitychange, or pageshow: those events must not reset
    // the page while a user returns from the Android/iOS file picker.
    void verify();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (!alive) return;

      // A real sign-out is still enforced immediately. Token refreshes and
      // other routine auth events do not trigger another profile check/re-render.
      if (event === "SIGNED_OUT") setState("no");
    });

    return () => {
      alive = false;
      requestId.current++;
      subscription.unsubscribe();
    };
  }, [verify]);

  if (state === "loading") {
    return <div className="loading-screen">ZERO DAY · جارٍ التحقق من الدخول</div>;
  }

  if (state === "retry") {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h2>تعذر التحقق مؤقتاً</h2>
          <p className="muted">
            جلسة دخولك محفوظة. تعذر الاتصال ببيانات الحساب الآن، ولن نخرجك من حسابك بسبب هذا الخطأ.
          </p>
          <button className="primary-btn" onClick={() => void verify()}>
            إعادة المحاولة
          </button>
        </section>
      </main>
    );
  }

  return state === "ok" ? <Outlet /> : <Navigate to="/login?blocked=1" replace />;
}
