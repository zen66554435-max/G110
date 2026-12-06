import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
const LOGO = "https://raw.githubusercontent.com/zen66554435-max/G110/main/Photoroom_20261119_101146.png";
const VIDEO = "https://cdn.jsdelivr.net/gh/zen66554435-max/G110@main/1796029842195504_oV431aoI.mp4";
export default function IntroScreen() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement|null>(null);
  const [soundOn,setSoundOn] = useState(false);
  const [soundError,setSoundError] = useState("");
  const enter = () => { sessionStorage.setItem("zero_day_intro_seen", "1"); navigate("/login"); };
  async function toggleSound() {
    const video=videoRef.current;
    if(!video)return;
    setSoundError("");
    if(soundOn){video.muted=true;setSoundOn(false);return;}
    try {
      video.muted=false;
      video.volume=0.75;
      await video.play();
      setSoundOn(true);
    } catch {
      video.muted=true;
      setSoundOn(false);
      setSoundError("تعذر تشغيل الصوت. اضغط مرة أخرى أو تحقق من وضع الصامت في جهازك.");
    }
  }
  return <main className="intro-screen">
    <video ref={videoRef} className="intro-video" autoPlay muted loop playsInline webkit-playsinline="true" preload="auto" poster="/images/welcome-zero-day.png" aria-hidden="true"><source src={VIDEO} type="video/mp4" /></video>
    <div className="intro-overlay" />
    <section className="intro-content">
      <img className="brand-logo" src={LOGO} alt="ZERO DAY" />
      <span className="eyebrow">SYSTEM ONLINE · DEVELOPER COMMUNITY</span>
      <h1>ZERO DAY</h1>
      <p>مجتمع المطورين والتقنية والأمن السيبراني الدفاعي</p>
      <div className="intro-actions"><button className="primary-btn" onClick={enter}>الدخول إلى المنتدى</button><button className="ghost-btn" onClick={() => navigate("/register")}>إنشاء حساب جديد</button></div>
      <button type="button" className="intro-sound-btn" onClick={toggleSound} aria-pressed={soundOn}>{soundOn ? "🔊 إيقاف صوت الخلفية" : "🔈 تشغيل صوت الخلفية"}</button>
      {soundError&&<small className="intro-sound-error" role="status">{soundError}</small>}
    </section>
  </main>;
}
