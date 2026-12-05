
import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    setMessage("");

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      setMessage("اسم المستخدم يجب أن يكون 3 إلى 24 حرفاً أو رقماً أو _");
      return;
    }

    if (password.length < 10) {
      setMessage("كلمة المرور يجب ألا تقل عن 10 أحرف");
      return;
    }

    setLoading(true);

    try {
      const { error } = await getSupabase().auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: username.trim()
          },
          emailRedirectTo: `${window.location.origin}/login`
        }
      });

      if (error) throw error;

      setMessage(
        "تم إرسال طلب التسجيل. تحقق من بريدك الإلكتروني لتأكيد الحساب."
      );
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "تعذر إنشاء الحساب"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-logo">ZERO DAY</div>
        <p className="auth-subtitle">انضم إلى مجتمعنا التقني</p>

        <form onSubmit={handleRegister}>
          <label htmlFor="username">اسم المستخدم</label>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
            autoComplete="username"
            required
          />

          <label htmlFor="email">البريد الإلكتروني</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            autoComplete="email"
            required
          />

          <label htmlFor="password">كلمة المرور</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="10 أحرف على الأقل"
            autoComplete="new-password"
            required
          />

          {message && (
            <p className="form-message" role="status">
              {message}
            </p>
          )}

          <button
            className="primary-btn"
            disabled={loading}
            type="submit"
          >
            {loading ? "جارٍ إنشاء الحساب..." : "إنشاء الحساب"}
          </button>
        </form>

        <div className="auth-footer">
          لديك حساب بالفعل؟
          <Link to="/login"> تسجيل الدخول</Link>
        </div>
      </section>
    </main>
  );
}
