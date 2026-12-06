import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const LOGO = "https://raw.githubusercontent.com/zen66554435-max/G110/main/Photoroom_20261119_101146.png";
const VIDEO = "https://cdn.jsdelivr.net/gh/zen66554435-max/G110@main/1796029842195504_oV431aoI.mp4";

export default function IntroScreen() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [soundError, setSoundError] = useState("");

  const enter = () => {
    try { sessionStorage.setItem("zero_day_intro_seen", "1"); } catch {}
    navigate("/login");
  };

  async function startVideo() {
    const video = videoRef.current;
    if (!video) return;
    try { await video.play(); } catch { /* autoplay may be blocked until interaction */ }
  }

  async function enableSound() {
    const video = videoRef.current;
    if (!video) return;
    setSoundError("");
    try {
      video.muted = false;
      video.volume = 0.8;
      await video.play();
      setSoundOn(true);
    } catch {
      video.muted = true;
      setSoundOn(false);
      setSoundError("اضغط تشغيل الصوت مرة أخرى، وتأكد أن وضع الصامت غير مفعّل.");
    }
  }

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    if (soundOn) {
      video.muted = true;
      setSoundOn(false);
    } else {
      void enableSound();
    }
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    void startVideo();

    const onCanPlay = () => { void startVideo(); };
    video.addEventListener("canplay", onCanPlay);
    return () => video.removeEventListener("canplay", onCanPlay);
  }, []);

  return (
    <main className="intro-screen">
      <div className="intro-video-container">
        <video
          ref={videoRef}
          className="intro-video"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          controlsList="nodownload nofullscreen noremoteplayback"
          aria-hidden="true"
        >
          <source src={VIDEO} type="video/mp4" />
        </video>
      </div>
      <div className="intro-blue-filter" />
      <div className="intro-blue-glow" />
      <section className="intro-content">
        <img className="brand-logo" src={LOGO} alt="ZERO DAY" />
        <span className="eyebrow">SYSTEM ONLINE · DEVELOPER COMMUNITY</span>
        <h1>ZERO DAY</h1>
        <p>مجتمع المطورين والتقنية والأمن السيبراني الدفاعي</p>
        <div className="intro-actions">
          <button className="primary-btn" onClick={enter}>
            <span className="intro-arabic-title">الدخول للمنتدى</span>
            <span className="intro-english-title">ZERO DAY — ENTER THE SYSTEM</span>
          </button>
          <button className="ghost-btn" onClick={() => navigate("/register")}>إنشاء حساب جديد</button>
        </div>
        <button type="button" className="intro-sound-btn" onClick={toggleSound} aria-pressed={soundOn}>
          {soundOn ? "🔊 إيقاف صوت الخلفية" : "🔈 تشغيل صوت الخلفية"}
        </button>
        {soundError && <small className="intro-sound-error" role="status">{soundError}</small>}
      </section>
    </main>
  );
}
