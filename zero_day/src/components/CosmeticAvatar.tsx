import type { CSSProperties } from "react";

type MemberCosmetic = {
  equipped_name_color?: string;
  equipped_avatar_frame?: string;
  equipped_profile_effect?: string;
  equipped_profile_background?: string;
  equipped_name_badge?: string;
  equipped_name_badge_color?: string;
  equipped_name_badge_glow?: string;
  equipped_name_badge_size?: number;
};
export type MemberCosmetics = MemberCosmetic | MemberCosmetic[] | null;

export function getMemberNameColor(cosmetics:MemberCosmetics | undefined){
  const item=Array.isArray(cosmetics)?cosmetics[0]:cosmetics;
  return item?.equipped_name_color||undefined;
}

export function getMemberNameFrameClass(cosmetics:MemberCosmetics | undefined){
  const item=Array.isArray(cosmetics)?cosmetics[0]:cosmetics;
  const effect=item?.equipped_profile_effect||"none";
  return effect==="none"?"":"zd-name-frame zd-name-frame-"+effect.replace(/^name-frame-/,"");
}

export default function CosmeticAvatar({src,fallback,cosmetics,size=42}:{src?:string|null;fallback:string;cosmetics?:MemberCosmetics;size?:number}) {
  const item=Array.isArray(cosmetics)?cosmetics[0]:cosmetics;
  const frame=(item?.equipped_avatar_frame||"none").replace(/^frame-/,"");
  const style={"--cosmetic-size":size+"px","--name-color":item?.equipped_name_color||"#EAF4FF"} as CSSProperties;
  return <span className={"avatar cosmetic-avatar cosmetic-frame-"+frame} style={{...style,width:size,height:size,flexBasis:size}}>
    {src?<img src={src} alt=""/>:fallback.slice(0,1).toUpperCase()}
  </span>;
}
