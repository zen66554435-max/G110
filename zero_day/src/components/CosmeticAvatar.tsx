import type { CSSProperties } from "react";

export type MemberCosmetics = {
  equipped_name_color?: string;
  equipped_avatar_frame?: string;
  equipped_profile_effect?: string;
  equipped_profile_background?: string;
} | MemberCosmetics[] | null;

export function getMemberNameColor(cosmetics:MemberCosmetics){\n  const item=Array.isArray(cosmetics)?cosmetics[0]:cosmetics;\n  return item?.equipped_name_color||undefined;\n}\n\nexport default function CosmeticAvatar({src,fallback,cosmetics,size=42}:{src?:string|null;fallback:string;cosmetics?:MemberCosmetics;size?:number}) {
  const item=Array.isArray(cosmetics)?cosmetics[0]:cosmetics;
  const frame=item?.equipped_avatar_frame||"none";
  const style={"--cosmetic-size":size+"px","--name-color":item?.equipped_name_color||"#EAF4FF"} as CSSProperties;
  return <span className={"avatar cosmetic-avatar cosmetic-frame-"+frame} style={{...style,width:size,height:size,flexBasis:size}}>
    {src?<img src={src} alt=""/>:fallback.slice(0,1).toUpperCase()}
  </span>;
}
