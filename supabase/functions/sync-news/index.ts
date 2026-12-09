import { createClient } from "npm:@supabase/supabase-js@2";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text", processEntities: true, htmlEntities: true });

function textValue(value: unknown, max = 1200): string {
  if (value == null) return "";
  const raw = typeof value === "string" || typeof value === "number"
    ? String(value)
    : typeof value === "object" && "#text" in value
      ? String((value as Record<string, unknown>)["#text"] ?? "")
      : "";
  return raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function pick(item: Record<string, unknown>, names: string[]) {
  for (const name of names) {
    const value = textValue(item[name]);
    if (value) return value;
  }
  return "";
}
function linkValue(value: unknown) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  for (const item of values) {
    if (typeof item === "string") return item.trim();
    if (item && typeof item === "object") {
      const row = item as Record<string, unknown>;
      const href = String(row["@href"] || "");
      if (href && (!row["@rel"] || row["@rel"] === "alternate")) return href;
    }
  }
  return "";
}
function imageValue(item: Record<string, unknown>) {
  for (const key of ["enclosure", "media:content", "media:thumbnail"]) {
    const values = Array.isArray(item[key]) ? item[key] as unknown[] : item[key] ? [item[key]] : [];
    for (const value of values) {
      if (value && typeof value === "object") {
        const url = String((value as Record<string, unknown>)["@url"] || "");
        if (/^https:\/\//i.test(url)) return url;
      }
    }
  }
  // Many publisher feeds embed their lead image inside description/content HTML
  // instead of using RSS enclosure or Media RSS fields.
  for (const key of ["content:encoded", "description", "summary", "content"]) {
    const value = item[key];
    const html = typeof value === "string" ? value :
      value && typeof value === "object" && "#text" in value
        ? String((value as Record<string, unknown>)["#text"] ?? "") : "";
    const match = html.match(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i);
    const candidate = match?.[1]?.replace(/&amp;/g, "&").trim() || "";
    if (/^https:\/\//i.test(candidate)) return candidate;
  }
  return null;
}
function safeFeedUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Feed URL must use HTTPS and cannot include credentials.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[") || host === "metadata.google.internal") {
    throw new Error("Private or local feed hosts are not allowed.");
  }
  return url;
}

async function fetchFeed(start: URL) {
  let current = start;
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetch(current, {
      headers: { "Accept": "application/atom+xml, application/rss+xml, application/xml, text/xml;q=0.9", "User-Agent": "ZERO-DAY-NewsBot/1.0" },
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Feed redirect did not include a Location header.");
      current = safeFeedUrl(new URL(location, current).toString());
      continue;
    }
    return response;
  }
  throw new Error("Feed exceeded the redirect limit.");
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey);
  const cronSecret = req.headers.get("x-news-cron-secret");

  if (cronSecret) {
    // Scheduled calls authenticate with a server-only Vault secret.
    // The Edge Function JWT gateway is disabled for this endpoint, so this check is mandatory.
    const { data: validCronSecret, error: cronAuthError } = await admin.rpc("verify_news_cron_secret", { _token: cronSecret });
    if (cronAuthError || validCronSecret !== true) return json({ error: "Invalid cron authorization" }, 401);
  } else {
    // Interactive calls still require a real, verified administrator session.
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: "Invalid session" }, 401);
    const { data: isAdmin, error: roleError } = await userClient.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (roleError || isAdmin !== true) return json({ error: "Administrator access required" }, 403);
  }
  const { data: sources, error: sourceError } = await admin.from("news_sources").select("id,name,feed_url,language").eq("enabled", true).limit(30);
  if (sourceError) return json({ error: sourceError.message }, 500);

  let processed = 0, failed = 0;
  const results: Array<{ source: string; count?: number; error?: string }> = [];
  for (const source of sources || []) {
    try {
      const feedUrl = safeFeedUrl(source.feed_url);
      const response = await fetchFeed(feedUrl);
      if (!response.ok) throw new Error("Feed returned HTTP " + response.status);
      const length = Number(response.headers.get("content-length") || 0);
      if (length > 2_000_000) throw new Error("Feed is larger than 2 MB.");
      const xml = await response.text();
      if (xml.length > 2_000_000) throw new Error("Feed is larger than 2 MB.");
      const parsed = parser.parse(xml) as Record<string, unknown>;
      const rss = parsed.rss as Record<string, unknown> | undefined;
      const channel = rss?.channel as Record<string, unknown> | undefined;
      const feed = parsed.feed as Record<string, unknown> | undefined;
      const rawEntries = channel?.item ?? feed?.entry ?? [];
      const entries = (Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : []).slice(0, 20);
      let count = 0;
      for (const raw of entries) {
        if (!raw || typeof raw !== "object") continue;
        const item = raw as Record<string, unknown>;
        const title = pick(item, ["title"]);
        const link = linkValue(item.link);
        if (!title || !/^https:\/\//i.test(link)) continue;
        const externalId = pick(item, ["guid", "id"]) || link;
        const summary = pick(item, ["description", "summary", "content:encoded", "content"]);
        const published = pick(item, ["pubDate", "published", "updated", "dc:date"]);
        const parsedDate = published ? new Date(published) : null;
        const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
        const payload = { source_id: source.id, external_id: externalId.slice(0, 1000), title: title.slice(0, 300), summary, original_url: link, source_name: source.name, language: source.language, image_url: imageValue(item), published_at: publishedAt, status: "published" };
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