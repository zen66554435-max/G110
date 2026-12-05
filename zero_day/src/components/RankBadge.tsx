import type { CSSProperties } from "react";

export type RankBadgeData={name_ar:string;color:string;frame_style:string;icon:string;animated?:boolean}|null|undefined;

export default function RankBadge({rank}:{rank:RankBadgeData}){
 if(!rank)return null;
 const symbol=rank.icon==="crown"?"♛":rank.icon==="star"?"✦":rank.icon==="activity"?"⌁":rank.icon==="award"?"✧":rank.icon==="circle-dot"?"◉":"◈";
 return <span className={`rank-badge rank-${rank.frame_style}${rank.animated?" rank-animated":""}`} style={{"--rank-color":rank.color} as CSSProperties} title={rank.name_ar}>
  <span aria-hidden="true">{symbol}</span>{rank.name_ar}
 </span>;
}
