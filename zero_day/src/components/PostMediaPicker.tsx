import { useEffect, useMemo, useRef } from "react";
import { FileImage, FileVideo, FileText, Plus, X } from "lucide-react";
import "./post-media-picker.css";

type Props={files:File[];onChange:(files:File[])=>void;disabled?:boolean};
const MAX_FILES=4,MAX_SIZE=15*1024*1024;
const supported=(file:File)=>file.type.startsWith("image/")||file.type==="video/mp4"||file.type==="application/pdf"||/\.(heic|heif|jpg|jpeg|png|webp|mp4|pdf)$/i.test(file.name);
export default function PostMediaPicker({files,onChange,disabled=false}:Props){
 const inputRef=useRef<HTMLInputElement|null>(null);
 const previews=useMemo(()=>files.map(file=>({file,url:file.type.startsWith("image/")?URL.createObjectURL(file):""})),[files]);
 useEffect(()=>()=>previews.forEach(item=>{if(item.url)URL.revokeObjectURL(item.url)}),[previews]);
 const addFiles=(incoming:FileList|null)=>{
  if(!incoming)return;
  const next=[...files];
  for(const file of Array.from(incoming)){
   if(next.length>=MAX_FILES)break;
   if(!supported(file)){continue;}
   if(file.size>MAX_SIZE)continue;
   if(!next.some(item=>item.name===file.name&&item.size===file.size&&item.lastModified===file.lastModified))next.push(file);
  }
  onChange(next);
  if(inputRef.current)inputRef.current.value="";
 };
 return <section className="post-upload-v2" aria-label="مرفقات المنشور">
  <div className="post-upload-v2-head"><div><strong>أضف صوراً إلى منشورك</strong><small>اختر من الصور أو الملفات على جهازك</small></div><span>{files.length}/{MAX_FILES}</span></div>
  <button type="button" className="post-upload-v2-trigger" disabled={disabled||files.length>=MAX_FILES} onClick={()=>inputRef.current?.click()}><span className="post-upload-v2-plus"><Plus size={19}/></span><span><b>اختيار ملفات</b><small>صور JPG وPNG وWebP وHEIC، فيديو MP4 أو PDF</small></span></button>
  <input ref={inputRef} className="post-upload-v2-input" type="file" accept="image/*,video/mp4,application/pdf,.heic,.heif" multiple disabled={disabled} onChange={event=>addFiles(event.currentTarget.files)}/>
  {previews.length>0&&<div className="post-upload-v2-list">{previews.map(({file,url},index)=>{const image=file.type.startsWith("image/")||/\.(heic|heif)$/i.test(file.name);const Icon=image?FileImage:file.type==="video/mp4"?FileVideo:FileText;return <div className="post-upload-v2-item" key={file.name+file.lastModified+index}>{url?<img src={url} alt={file.name}/>:<span className="post-upload-v2-file-icon"><Icon size={22}/></span>}<span className="post-upload-v2-name"><b>{file.name}</b><small>{(file.size/1024/1024).toFixed(1)} MB</small></span><button type="button" aria-label={"إزالة "+file.name} disabled={disabled} onClick={()=>onChange(files.filter((_,i)=>i!==index))}><X size={16}/></button></div>})}</div>}
  <p className="post-upload-v2-hint">حتى 4 مرفقات · الحد الأقصى 15MB لكل ملف. الصور الكبيرة تُجهّز تلقائياً قبل الرفع.</p>
 </section>;
}
