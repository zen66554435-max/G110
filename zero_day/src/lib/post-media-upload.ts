import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_BYTES=15*1024*1024;
const ALLOWED=new Set(["image/jpeg","image/png","image/webp","video/mp4","application/pdf"]);
const wait=(ms:number)=>new Promise(resolve=>window.setTimeout(resolve,ms));

async function prepareImage(file:File):Promise<File>{
 const ext=file.name.split(".").pop()?.toLowerCase()||"";
 const isHeic=/^(heic|heif)$/.test(ext)||/image\/hei[cf]/i.test(file.type);
 if(!file.type.startsWith("image/")&&!isHeic)return file;
 if(!isHeic&&file.size<900*1024&&ALLOWED.has(file.type))return file;
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file)}catch{
  if(isHeic)throw new Error("تعذر قراءة صورة HEIC على هذا المتصفح. افتح الصورة من تطبيق الصور وشاركها بصيغة JPEG، أو اختر خيار الأكثر توافقاً.");
  if(ALLOWED.has(file.type))return file;
  throw new Error("صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP.");
 }
 try{
  const scale=Math.min(1,1920/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext("2d");
  if(!context)throw new Error("تعذر تجهيز الصورة على هذا الجهاز.");
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("تعذر ضغط الصورة")),"image/webp",0.84));
  if(!isHeic&&blob.size>=file.size&&ALLOWED.has(file.type))return file;
  const name=file.name.replace(/\.[^.]+$/,"")||"image";
  return new File([blob],name+".webp",{type:"image/webp",lastModified:Date.now()});
 }finally{bitmap.close()}
}

export async function uploadPostMedia(db:SupabaseClient,ownerId:string,postId:string,source:File){
 if(source.size<=0)throw new Error("الملف المحدد فارغ.");
 if(source.size>MAX_BYTES)throw new Error("حجم الملف يتجاوز 15MB.");
 const file=await prepareImage(source);
 if(!ALLOWED.has(file.type))throw new Error("صيغة الملف غير مدعومة. استخدم JPG أو PNG أو WebP أو MP4 أو PDF.");
 const extension=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":file.type==="image/webp"?"webp":file.type==="video/mp4"?"mp4":"pdf";
 let lastError:Error|null=null;
 for(let attempt=0;attempt<3;attempt++){
  const path=ownerId+"/"+postId+"/"+crypto.randomUUID()+"."+extension;
  const {error}=await db.storage.from("post-media").upload(path,file,{contentType:file.type,cacheControl:"31536000",upsert:false});
  if(!error)return {path,file};
  lastError=error;
  if(attempt<2)await wait(500*(attempt+1));
 }
 const message=lastError?.message||"خطأ غير معروف";
 if(/row-level security|permission|not authorized|unauthorized/i.test(message))throw new Error("رفضت صلاحيات التخزين رفع الصورة. تحقق من سياسة مجلد post-media في Supabase.");
 if(/payload|too large|size/i.test(message))throw new Error("حجم الملف أكبر من الحد المسموح به.");
 throw new Error("فشل رفع الملف بعد 3 محاولات: "+message);
}
