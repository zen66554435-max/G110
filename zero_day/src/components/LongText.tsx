import { useState } from "react";

export default function LongText({text,limit=420}:{text:string;limit?:number}){
 const [expanded,setExpanded]=useState(false);
 if(text.length<=limit)return <p className="post-body">{text}</p>;
 const preview=text.slice(0,Math.ceil(text.length/2));
 return <div className="post-body long-text"><p>{expanded?text:preview+ "…"}</p><button type="button" className="long-text-toggle" onClick={()=>setExpanded(v=>!v)}>{expanded?"عرض أقل":"عرض المزيد"}</button></div>;
}
