
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

export default function Home() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");

  useEffect(() => {
    getSupabase().auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? "");
    });
  }, []);

  async function logout() {
    const { error } = await getSupabase().auth.signOut();

    if (error) {
      window.alert("تعذر تسجيل الخروج");
      return;
    }

    navigate("/login", { replace: true });
  }

  return (
    <main className="home-page">
      <header className="site-header">
        <div className="site-logo">ZERO DAY</div>
        <button className="text-btn" onClick={logout}>
          تسجيل الخروج
        </button>
      </header>

      <section className="welcome-panel">
        <span className="system-label">SYSTEM ONLINE</span>
        <h1>مرحباً بك في ZERO DAY</h1>
        <p>مجتمع المطورين والتقنية والأمن السيبراني الدفاعي.</p>
        <p className="user-email">{email}</p>
      </section>

      <section className="coming-section">
        <h2>عالم المطورين</h2>
        <p>سيتم توصيل أقسام المنتدى بقاعدة البيانات في المراحل التالية.</p>
      </section>
    </main>
  );
}
