import { useMemo,useState } from "react";
import { Link } from "react-router-dom";

const templates:Record<string,string>={
 javascript:'function main() {\n  // اكتب منطقك هنا\n  return "ZERO DAY";\n}\n\nconsole.log(main());\n',
 typescript:'type Result = { ok: boolean; message: string };\n\nfunction main(): Result {\n  return { ok: true, message: "ZERO DAY" };\n}\n',
 python:'def main() -> str:\n    return "ZERO DAY"\n\n\nif __name__ == "__main__":\n    print(main())\n',
 html:'<!doctype html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>ZERO DAY</title></head>\n<body><main><h1>ZERO DAY</h1></main></body>\n</html>\n',
 css:':root { color-scheme: dark; }\n\n.zero-day {\n  color: #008cff;\n  background: #030812;\n}\n',
 sql:'-- استخدم معاملات محددة وسياسات RLS\nselect id, created_at\nfrom public.posts\nwhere status = \'published\'\norder by created_at desc\nlimit 20;\n',
 csharp:'using System;\n\npublic static class Program\n{\n    public static void Main()\n    {\n        Console.WriteLine("ZERO DAY");\n    }\n}\n',
 react:'import { useState } from "react";\n\nexport function ZeroDayPanel() {\n  const [ready, setReady] = useState(false);\n  return <button onClick={() => setReady(value => !value)}>{ready ? "Ready" : "Start"}</button>;\n}\n',
 node:'import { createServer } from "node:http";\n\nconst server = createServer((_request, response) => {\n  response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });\n  response.end("ZERO DAY");\n});\n\nserver.listen(3000);\n',
 cpp:'#include <iostream>\n\nint main() {\n    std::cout << "ZERO DAY\\n";\n    return 0;\n}\n',
 java:'public class Main {\n    public static void main(String[] args) {\n        System.out.println("ZERO DAY");\n    }\n}\n',
 kotlin:'fun main() {\n    println("ZERO DAY")\n}\n',
 swift:'import Foundation\n\n@main\nstruct ZeroDayApp {\n    static func main() {\n        print("ZERO DAY")\n    }\n}\n',
 unity:'using UnityEngine;\n\npublic class ZeroDayController : MonoBehaviour\n{\n    private void Start()\n    {\n        Debug.Log("ZERO DAY");\n    }\n}\n'
};
const languages=[["javascript","JavaScript"],["typescript","TypeScript"],["python","Python"],["html","HTML"],["css","CSS"],["sql","SQL"],["csharp","C#"],["react","React"],["node","Node.js"],["cpp","C++"],["java","Java"],["kotlin","Kotlin"],["swift","Swift"],["unity","Unity C#"]];
function analyze(source:string){
 const findings:string[]=[];
 if(!source.trim())findings.push("المحرر فارغ؛ أضف كوداً أولاً.");
 if(/\beval\s*\(|new\s+Function\s*\(/.test(source))findings.push("تحذير أمني: تجنّب eval وFunction الديناميكيين.");
 if(/innerHTML\s*=/.test(source))findings.push("تحذير XSS: لا تضع مدخلات المستخدم مباشرة في innerHTML.");
 if(/document\.write\s*\(/.test(source))findings.push("تحذير: document.write قد يسبب مشاكل أمنية وتجريبية.");
 if(/\bSELECT\s+\*\s+FROM\b/i.test(source))findings.push("راجع الحاجة إلى SELECT * وحدد الأعمدة المطلوبة.");
 if(source.split("\n").some(line=>line.length>160))findings.push("هناك أسطر طويلة تتجاوز 160 حرفاً؛ فكر في تقسيمها.");
 if(!findings.length)findings.push("لم تُكتشف الأنماط المحددة في الفحص الثابت. هذا لا يثبت خلو الكود من الأخطاء.");
 return findings;
}

export default function CodeLab(){
 const [language,setLanguage]=useState("javascript");const [code,setCode]=useState(templates.javascript);const [result,setResult]=useState<string[]|null>(null);
 const findings=useMemo(()=>result,[result]);
 function changeLanguage(value:string){setLanguage(value);setCode(templates[value]||"");setResult(null);}
 async function copy(){try{await navigator.clipboard.writeText(code);}catch{setResult(["تعذر الوصول إلى الحافظة. انسخ النص من المحرر يدوياً."]);}}
 return <main className="lab-shell"><header className="directory-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">DEVELOPER WORKSPACE</span><h1>مختبر المطورين</h1><p className="muted">مساحة كتابة وتحليل ثابت للكود داخل المتصفح دون تشغيله على خادم المنتدى.</p></div><Link className="ghost-btn small" to="/security">مركز الأمن</Link></header>
 <section className="panel lab-workspace"><div className="lab-toolbar"><label>لغة البرمجة<select value={language} onChange={e=>changeLanguage(e.target.value)}>{languages.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><div><button className="ghost-btn small" onClick={()=>{setCode(templates[language]||"");setResult(null);}}>قالب البداية</button><button className="ghost-btn small" onClick={()=>void copy()}>نسخ الكود</button><button className="primary-btn small" onClick={()=>setResult(analyze(code))}>تحليل ثابت</button></div></div>
 <textarea className="lab-editor" spellCheck={false} value={code} onChange={e=>{setCode(e.target.value);setResult(null);}} aria-label="محرر الكود"/>
 <div className="lab-status"><span>{language.toUpperCase()}</span><span>{code.length.toLocaleString()} حرف</span><span>{code.split("\n").length} سطر</span></div>
 {findings&&<section className="lab-results"><h2>نتيجة التحليل</h2><ul>{findings.map((item,i)=><li key={i}>{item}</li>)}</ul><p className="muted tiny">الفحص ثابت ومحدود بالأنماط المذكورة؛ لا يشغّل الكود ولا يغني عن الاختبارات أو مراجعة أمنية متخصصة.</p></section>}
 </section></main>;
}
