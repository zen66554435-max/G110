import type { CSSProperties } from "react";

type Rank={name_ar:string;color:string;frame_style:string;icon:string;animated?:boolean};
export type RankBadgeData=Rank|Rank[]|null|undefined;

export default function RankBadge({rank}:{rank:RankBadgeData}){
 const value=Array.isArray(rank)?rank[0]:rank;
 if(!value)return null;
 const symbol=value.icon==="crown"?"♛":value.icon==="star"?"✦":value.icon==="activity"?"⌁":value.icon==="award"?"✧":value.icon==="circle-dot"?"◉":"◈";
 return <span className={`rank-badge rank-${value.frame_style}${value.animated?" rank-animated":""}`} style={{"--rank-color":value.color} as CSSProperties} title={value.name_ar}>
  <span aria-hidden="true">{symbol}</span>{value.name_ar}
 </span>;
}
