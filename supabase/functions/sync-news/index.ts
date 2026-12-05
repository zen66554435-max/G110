import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function plainText(value: string, max = 1200) {
  const doc = new DOMParser().parseFromString(value, "text/html");
  return (doc.body?.textContent || "").replace(/\s+/g, " ").trim().slice(0, max);
}
function childText(node: Element, names: string[]) {
  for (const name of names) {
    const found = node.getElementsByTagName(name)[0];
    if (found?.textContent?.trim()) return found.textContent.trim();
  }
  return "";
}
function entryLink(node: Element) {
  const link = node.getElementsByTagName("link")[0];
  return link ? (link.getAttribute("href") || link.textContent?.trim() || "") : "";
}
function entryImage(node: Element) {
  for (const tag of ["enclosure", "media:content", "media:thumbnail"]) {
    const el = node.getElementsByTagName(tag)[0];
    const url = el?.getAttribute("url");
    if (url && /^https:\/\//i.test(url)) return url;
  }
  return null;
}
function safeFeedUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Feed URL must use HTTPS and cannot include credentials.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[") || host === "metadata.google.internal") throw new Error("Private or local feed hosts are not allowed.");
  return url;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "Invalid session" }, 401);
  const { data: isAdmin, error: roleError } = await userClient.rpc("has_role", { _user_id: user.id, _role: "admin" });
  if (roleError || isAdmin !== true) return json({ error: "Administrator access required" }, 403);

  const admin = createClient(url, serviceKey);
  const { data: sources, error: sourceError } = await admin.from("news_sources").select("id,name,feed_url,language").eq("enabled", true).limit(30);
  if (sourceError) return json({ error: sourceError.message }, 500);

  let processed = 0, failed = 0;
  const results: Array<{ source: string; count?: number; error?: string }> = [];
  for (const source of sources || []) {
    try {
      const feedUrl = safeFeedUrl(source.feed_url);
      const response = await fetch(feedUrl, { headers: { "Accept": "application/atom+xml, application/rss+xml, application/xml, text/xml;q=0.9", "User-Agent": "ZERO-DAY-NewsBot/1.0" }, redirect: "manual", signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error("Feed returned HTTP " + response.status);
      const length = Number(response.headers.get("content-length") || 0);
      if (length > 2_000_000) throw new Error("Feed is larger than 2 MB.");
      const xml = await response.text();
      if (xml.length > 2_000_000) throw new Error("Feed is larger than 2 MB.");
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      if (doc.querySelector("parsererror")) throw new Error("Invalid XML feed.");
      const nodes = [...doc.getElementsByTagName("item"), ...doc.getElementsByTagName("entry")].slice(0, 20);
      let count = 0;
      for (const item of nodes) {
        const title = plainText(childText(item, ["title"]), 300);
        const link = entryLink(item);
        if (!title || !/^https:\/\//i.test(link)) continue;
        const externalId = childText(item, ["guid", "id"]) || link;
        const summary = plainText(childText(item, ["description", "summary", "content", "content:encoded"]), 1200);
        const published = childText(item, ["pubDate", "published", "updated", "dc:date"]);
        const parsedDate = published ? new Date(published) : null;
        const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
        const payload = { source_id: source.id, external_id: externalId.slice(0, 1000), title, summary, original_url: link, source_name: source.name, language: source.language, image_url: entryImage(item), published_at: publishedAt, status: "published" };
        const { error } = await admin.from("news").upsert(payload, { onConflict: "source_id,external_id" });
        if (error) throw new Error(error.message);
        count++;
      }
      await admin.from("news_sources").update({ last_fetched_at: new Date().toISOString(), last_error: null }).eq("id", source.id);
      processed += count;
      results.push({ source: source.name, count });
    } catch (error) {
      failed++;
      const message = error instanceof Error ? error.message : "Unknown feed error";
      await admin.from("news_sources").update({ last_fetched_at: new Date().toISOString(), last_error: message.slice(0, 500) }).eq("id", source.id);
      results.push({ source: source.name, error: message });
    }
  }
  return json({ ok: failed === 0, sources: sources?.length || 0, processed, failed, results });
});