
import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error } = await getSupabase().auth.signInWithPassword({
        email: email.trim(),
        password
      });

      if (error) throw error;

      navigate("/home", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر تسجيل الدخول"
      );
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    if (!email.trim()) {
      setError("أدخل بريدك الإلكتروني أولاً");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { error } = await getSupabase().auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/reset-password`
        }
      );

      if (error) throw error;

      setError("تم إرسال رابط استعادة كلمة المرور إذا كان البريد مسجلاً.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر إرسال رابط الاستعادة"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-logo">ZERO DAY</div>

        <p className="auth-subtitle">
          مرحباً بعودتك إلى مجتمع المطورين
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="email">البريد الإلكتروني</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            required
          />

          <label htmlFor="password">كلمة المرور</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="أدخل كلمة المرور"
            required
          />

          {error && (
            <p className="form-message" role="status">
              {error}
            </p>
          )}

          <button
            className="primary-btn"
            type="submit"
            disabled={loading}
          >
            {loading ? "جارٍ التحقق..." : "تسجيل الدخول"}
          </button>
        </form>

        <button
          className="text-btn"
          type="button"
          onClick={resetPassword}
          disabled={loading}
        >
          نسيت كلمة المرور؟
        </button>

        <div className="auth-footer">
          ليس لديك حساب؟
          <Link to="/register"> إنشاء حساب جديد</Link>
        </div>

        <Link className="back-link" to="/">
          العودة إلى البداية
        </Link>
      </section>
    </main>
  );
}
