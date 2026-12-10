import type { CSSProperties } from "react";
const BADGE_GIF_URL = "https://raw.githubusercontent.com/zen66554435-max/G110/main/AaJe6yAkZqsLeym_0JZVlQ_AaJe6yAkkCuoYDPxO78VJQ_V1.gif";
type Props = { slug?: string | null; className?: string; color?: string; glow?: string; size?: number };
export default function NameBadge({ slug, className = "", color = "#20BFFF", glow = "#20BFFF", size = 30 }: Props) {
  if (!slug || slug === "none" || slug !== "dragon-name-badge") return null;
  const hue = (() => { const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1]; if (!hex) return 195; const r=parseInt(hex.slice(0,2),16)/255,g=parseInt(hex.slice(2,4),16)/255,b=parseInt(hex.slice(4,6),16)/255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min; if(!d)return 0; let h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4; return Math.round((h*60+360)%360); })();
  const style = { "--zd-name-badge-filter":"url(#zd-name-badge-white-key)","--zd-name-badge-hue":hue+"deg","--zd-name-badge-color":color,"--zd-name-badge-glow":glow,"--zd-name-badge-size":size+"px" } as CSSProperties;
  return <span className={"zd-name-badge "+className} style={style} role="img" aria-label="شارة التنين المفعّلة">
    <svg className="zd-name-badge-filter-defs" aria-hidden="true" focusable="false"><defs><filter id="zd-name-badge-white-key" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -0.333 -0.333 -0.333 0 1" /></filter></defs></svg>
    <span className="zd-name-badge-window"><img src={BADGE_GIF_URL} alt="" loading="lazy" /></span>
  </span>;
}
