type Rank = {id:string;slug:string;name_ar:string;name_en?:string;color:string;frame_style:string;icon:string;animated:boolean;priority:number};
export default function RankBadge({rank}:{rank:Rank|null|undefined}){
 if(!rank)return null;
 const shape=rank.slug==="beginner"
  ? <><circle cx="50" cy="50" r="37" fill="none" stroke="currentColor" strokeWidth="5"/><circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeWidth="2" opacity=".8"/><circle cx="50" cy="50" r="7" fill="currentColor"/></>
  : rank.slug==="active"
  ? <><path d="M50 7 87 28 87 72 50 93 13 72 13 28Z" fill="none" stroke="currentColor" strokeWidth="5"/><path d="M50 20 74 34 74 66 50 80 26 66 26 34Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m50 30 7 14 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2Z" fill="currentColor"/></>
  : rank.slug==="professional"
  ? <><path d="m50 5 38 22-4 45-34 23-34-23-4-45Z" fill="none" stroke="currentColor" strokeWidth="5"/><path d="m50 20 25 15-4 30-21 17-21-17-4-30Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m50 28 7 14 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2Z" fill="currentColor"/></>
  : rank.slug==="expert"
  ? <><path d="M50 5 62 19 83 13 79 35 96 50 79 65 83 87 62 81 50 96 38 81 17 87 21 65 4 50 21 35 17 13 38 19Z" fill="none" stroke="currentColor" strokeWidth="4"/><path d="M50 24 76 38 71 68 50 86 29 68 24 38Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m50 31 7 14 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2Z" fill="currentColor"/></>
  : rank.slug==="legend"
  ? <><path d="M50 4 64 25 90 14 83 43 99 57 77 71 70 95 50 82 30 95 23 71 1 57 17 43 10 14 36 25Z" fill="none" stroke="currentColor" strokeWidth="4"/><path d="m25 48 10-19 15 13 15-13 10 19-5 30-20 13-20-13Z" fill="none" stroke="currentColor" strokeWidth="3"/><path d="m30 48 10 6 10-16 10 16 10-6-4 24-16 12-16-12Z" fill="currentColor"/></>
  : <><path d="M50 3 63 21 86 8 81 34 99 49 81 64 86 91 63 78 50 97 37 78 14 91 19 64 1 49 19 34 14 8 37 21Z" fill="none" stroke="currentColor" strokeWidth="5"/><path d="M25 42 36 20 50 34 64 20 75 42 69 70 50 86 31 70Z" fill="none" stroke="currentColor" strokeWidth="3"/><path d="m28 47 10 4 12-20 12 20 10-4-6 21-16 12-16-12Z" fill="currentColor"/></>;
 return <span className={`rank-badge rank-${rank.frame_style}${rank.animated?" rank-animated":""} rank-${rank.slug}`} style={{"--rank-color":rank.color} as React.CSSProperties} title={rank.name_ar}>
  <svg className="rank-emblem-svg" viewBox="0 0 100 100" aria-hidden="true">{shape}</svg><span>{rank.name_ar}</span>
 </span>;
}
