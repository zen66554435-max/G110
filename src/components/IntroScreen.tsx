
import { useNavigate } from "react-router-dom";

const VIDEO_URL =
  "https://cdn.jsdelivr.net/gh/zen66554435-max/G110@main/1796029842195504_oV431aoI.mp4";

export default function IntroScreen() {
  const navigate = useNavigate();

  function enterForum() {
    sessionStorage.setItem("zero_day_intro_seen", "1");
    navigate("/login");
  }

  return (
    <main className="intro-screen">
      <div className="video-container">
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        >
          <source src={VIDEO_URL} type="video/mp4" />
        </video>
      </div>

      <div className="blue-filter" />
      <div className="blue-glow" />

      <div className="intro-brand">
        <span className="intro-system">SYSTEM ONLINE</span>
        <h1>ZERO DAY</h1>
        <p>THE DEVELOPER COMMUNITY</p>
      </div>

      <div className="button-container">
        <button
          type="button"
          className="enter-btn"
          onClick={enterForum}
        >
          <span className="arabic-title">
            الدخول للمنتدى
          </span>

          <span className="english-title">
            ZERO DAY — ENTER THE SYSTEM
          </span>
        </button>
      </div>
    </main>
  );
}
