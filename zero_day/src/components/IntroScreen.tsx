import { useNavigate } from "react-router-dom";
const LOGO = "https://raw.githubusercontent.com/zen66554435-max/G110/main/Photoroom_20261119_101146.png";
const VIDEO = "https://cdn.jsdelivr.net/gh/zen66554435-max/G110@main/1796029842195504_oV431aoI.mp4";
export default function IntroScreen() {
  const navigate = useNavigate();
  const enter = () => { sessionStorage.setItem("zero_day_intro_seen", "1"); navigate("/login"); };
  return <main className="intro-screen">
    <video className="intro-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true"><source src={VIDEO} type="video/mp4" /></video>
    <div className="intro-overlay" />
    <section className="intro-content">
      <img className="brand-logo" src={LOGO} alt="ZERO DAY" />
      <span className="eyebrow">SYSTEM ONLINE · DEVELOPER COMMUNITY</span>
      <h1>ZERO DAY</h1>
      <p>مجتمع المطورين والتقنية والأمن السيبراني الدفاعي</p>
      <div className="intro-actions"><button className="primary-btn" onClick={enter}>الدخول إلى المنتدى</button><button className="ghost-btn" onClick={() => navigate("/register")}>إنشاء حساب جديد</button></div>
    </section>
  </main>;
}