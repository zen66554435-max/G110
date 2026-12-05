import type { CSSProperties } from "react";

type Rank={name_ar:string;color:string;frame_style:string;icon:string;animated?:boolean};\nexport type RankBadgeData=Rank|Rank[]|null|undefined;

export default function RankBadge({rank}:{rank:RankBadgeData}){
 if(!rank)return null;
 const symbol=value.icon==="crown"?"♛":rank.icon==="star"?"✦":rank.icon==="activity"?"⌁":rank.icon==="award"?"✧":rank.icon==="circle-dot"?"◉":"◈";
 return <span className={`rank-badge rank-${value.frame_style}${value.animated?" rank-animated":""}`} style={{"--rank-color":value.color} as CSSProperties} title={value.name_ar}>
  <span aria-hidden="true">{symbol}</span>{rank.name_ar}
 </span>;
}
