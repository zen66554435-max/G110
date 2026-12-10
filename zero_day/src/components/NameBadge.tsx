import type { CSSProperties } from "react";
const BADGE_GIF_URL = "https://raw.githubusercontent.com/zen66554435-max/G110/main/AaJe6yAkZqsLeym_0JZVlQ_AaJe6yAkkCuoYDPxO78VJQ_V1.gif";
export default function NameBadge({ slug, className = "" }: { slug?: string | null; className?: string }) {
  if (!slug || slug === "none" || slug !== "dragon-name-badge") return null;
  const style = { "--zd-name-badge-filter": "url(#zd-name-badge-white-key)" } as CSSProperties;
  return <span className={"zd-name-badge " + className} style={style} role="img" aria-label="شارة التنين المفعّلة">
    <svg className="zd-name-badge-filter-defs" aria-hidden="true" focusable="false"><defs><filter id="zd-name-badge-white-key" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -0.333 -0.333 -0.333 0 1" /></filter></defs></svg>
    <span className="zd-name-badge-window"><img src={BADGE_GIF_URL} alt="" loading="lazy" /></span>
  </span>;
}
