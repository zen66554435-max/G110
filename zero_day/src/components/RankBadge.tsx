import React from "react";
import { Award, CircleDot, Crown, Gem, Shield, ShieldCheck, Star } from "lucide-react";

type Rank = {id:string;slug:string;name_ar:string;name_en?:string;color:string;frame_style:string;icon:string;animated:boolean;priority:number;html_template?:string};
const ALLOWED_TAGS=new Set(["SPAN","B","STRONG","I","EM","SMALL","BR","CODE","U"]);
const ALLOWED_STYLES=new Set(["color","background-color","border-color","border-radius","padding","font-weight","font-size","letter-spacing","text-shadow"]);
function safeRankHtml(source:string){
 if(typeof DOMParser==="undefined")return "";
 const doc=new DOMParser().parseFromString(source,"text/html");
 const clean=(node:Node):string=>Array.from(node.childNodes).map(child=>{
  if(child.nodeType===Node.TEXT_NODE)return (child.textContent||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  if(!(child instanceof HTMLElement)||!ALLOWED_TAGS.has(child.tagName))return Array.from(child.childNodes).map(clean).join("");
  const attrs:string[]=[];
  if(child.hasAttribute("class")){const cls=(child.getAttribute("class")||"").split(/\s+/).filter(x=>/^[a-zA-Z0-9_-]{1,32}$/.test(x)).slice(0,4).join(" ");if(cls)attrs.push('class="'+cls+'"');}
  if(child.hasAttribute("style")){const styles=(child.getAttribute("style")||"").split(";").map(part=>part.split(":" )).filter(pair=>pair.length>=2).map(([key,...value])=>[key.trim().toLowerCase(),value.join(":").trim()]).filter(([key,value])=>ALLOWED_STYLES.has(key)&&value.length<80&&!/url|expression|javascript|@import/i.test(value)&&/^[#(),.%\w\s-]+$/.test(value)).map(([key,value])=>key+":"+value).join(";");if(styles)attrs.push('style="'+styles+'"');}
  return "<"+child.tagName.toLowerCase()+(attrs.length?" "+attrs.join(" "):"")+">"+(child.tagName==="BR"?"":Array.from(child.childNodes).map(clean).join("")+"</"+child.tagName.toLowerCase()+">");
 }).join("");
 return clean(doc.body);
}
const rankIcon=(rank:Rank)=>{
 const key=(rank.slug+" "+rank.icon+" "+(rank.name_en||"")+" "+rank.name_ar).toLowerCase();
 if(/admin|مدير|إدارة/.test(key))return Crown;
 if(/legend|أسطورة/.test(key))return Crown;
 if(/expert|خبير/.test(key))return Gem;
 if(/pro|محترف/.test(key))return ShieldCheck;
 if(/active|نشط/.test(key))return Star;
 if(/beginner|مبتدئ/.test(key))return CircleDot;
 if(/shield|حماية|أمن/.test(key))return Shield;
 return Award;
};
export default function RankBadge({rank}:{rank:Rank|null|undefined}){
 if(!rank)return null;
 const template=rank.html_template?.trim();
 return <span className={"rank-badge rank-"+rank.frame_style+(rank.animated?" rank-animated":"")+(template?" rank-custom-html":"")} style={{"--rank-color":rank.color} as React.CSSProperties} title={rank.name_ar}>
  {template?<span className="rank-custom-content" dangerouslySetInnerHTML={{__html:safeRankHtml(template)}}/>:<><span className="rank-icon" aria-hidden="true">{React.createElement(rankIcon(rank),{size:14,strokeWidth:1.9})}</span><span>{rank.name_ar}</span></>}
 </span>;
}
