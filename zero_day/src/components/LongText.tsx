import { useState, type ReactNode } from "react";

function inline(text:string):ReactNode[]{
 const pattern=/\*\*(.+?)\*\*|_(.+?)_|\[(.+?)\]\((https?:\/\/[^\s)]+)\)|\[color=(#[0-9a-fA-F]{6})\](.+?)\[\/color\]|\[size=(14|16|18|22|26)\](.+?)\[\/size\]/g;
 const nodes:ReactNode[]=[];let last=0;let match:RegExpExecArray|null;
 while((match=pattern.exec(text))!==null){
  if(match.index>last)nodes.push(text.slice(last,match.index));
  if(match[1])nodes.push(<strong key={match.index}>{match[1]}</strong>);
  else if(match[2])nodes.push(<em key={match.index}>{match[2]}</em>);
  else if(match[3]&&match[4])nodes.push(<a key={match.index} href={match[4]} target="_blank" rel="noreferrer">{match[3]}</a>);
  else if(match[5]&&match[6])nodes.push(<span key={match.index} style={{color:match[5]}}>{match[6]}</span>);
  else if(match[7]&&match[8])nodes.push(<span key={match.index} style={{fontSize:match[7]+"px"}}>{match[8]}</span>);
  last=pattern.lastIndex;
 }
 if(last<text.length)nodes.push(text.slice(last));
 return nodes;
}
function formatted(text:string){
 return text.split("\n").map((line,index)=>{
  if(line.startsWith("# "))return <h3 className="post-text-heading" key={index}>{inline(line.slice(2))}</h3>;
  if(line.startsWith("- "))return <p className="post-list-line" key={index}><span aria-hidden="true">•</span> {inline(line.slice(2))}</p>;
  return <p className={line.trim()?"post-text-line":"post-text-line post-text-empty"} key={index}>{inline(line)}</p>;
 });
}
export default function LongText({text,limit=420}:{text:string;limit?:number}){
 const [expanded,setExpanded]=useState(false);
 const value=text.length<=limit||expanded?text:text.slice(0,Math.ceil(text.length/2))+"…";
 return <div className="post-body long-text">{formatted(value)}{text.length>limit&&<button type="button" className="long-text-toggle" onClick={()=>setExpanded(v=>!v)}>{expanded?"عرض أقل":"عرض المزيد"}</button>}</div>;
}
