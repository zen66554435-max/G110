import type { SupabaseClient } from "@supabase/supabase-js";
const PROTOCOL = "ZD-E2EE-P256-v1";
const STORAGE_PREFIX = "zero-day.identity.";

function toBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}
function fromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
export function getProtocolVersion() { return PROTOCOL; }

export async function getOrCreateIdentity(userId: string, db: SupabaseClient) {
  const storageKey = STORAGE_PREFIX + userId;
  let privateJwk: JsonWebKey | null = null;
  let publicKey = "";
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    try {
      const parsed = JSON.parse(saved) as { privateJwk: JsonWebKey; publicKey: string; deviceId?: string };
      privateJwk = parsed.privateJwk;
      publicKey = parsed.publicKey;
    } catch { localStorage.removeItem(storageKey); }
  }
  if (!privateJwk || !publicKey) {
    const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    publicKey = toBase64(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
    localStorage.setItem(storageKey, JSON.stringify({ privateJwk, publicKey }));
  }
  const parsed = JSON.parse(localStorage.getItem(storageKey)!) as { privateJwk: JsonWebKey; publicKey: string; deviceId?: string };
  const privateKey = await crypto.subtle.importKey("jwk", privateJwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  let deviceId = parsed.deviceId;
  if (deviceId) {
    const { data } = await db.from("user_devices").select("id").eq("id", deviceId).eq("user_id", userId).is("revoked_at", null).maybeSingle();
    if (!data) deviceId = undefined;
  }
  if (!deviceId) {
    const { data, error } = await db.from("user_devices").insert({
      user_id: userId, device_label: navigator.userAgent.slice(0, 100),
      identity_public_key: publicKey, protocol_version: PROTOCOL
    }).select("id").single();
    if (error) throw error;
    deviceId = data.id;
    localStorage.setItem(storageKey, JSON.stringify({ privateJwk, publicKey, deviceId }));
  } else {
    await db.from("user_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", deviceId);
  }
  if (!deviceId) throw new Error("تعذر تسجيل جهاز التشفير.");
  return { privateKey, publicKey, deviceId };
}

async function deriveKey(privateKey: CryptoKey, otherPublicKey: string) {
  const publicKey = await crypto.subtle.importKey("raw", fromBase64(otherPublicKey), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const material = await crypto.subtle.deriveBits({ name: "ECDH", public: publicKey }, privateKey, 256);
  const hkdfKey = await crypto.subtle.importKey("raw", material, "HKDF", false, ["deriveBits"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("ZERO-DAY-chat-v1"), info: new TextEncoder().encode("direct-message") },
    hkdfKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
export async function encryptDirectMessage(text: string, privateKey: CryptoKey, recipientPublicKey: string) {
  const key = await deriveKey(privateKey, recipientPublicKey);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, new TextEncoder().encode(text));
  return { ciphertext: toBase64(new Uint8Array(ciphertext)), nonce: toBase64(nonce) };
}
export async function decryptDirectMessage(ciphertext: string, nonce: string, privateKey: CryptoKey, otherPublicKey: string) {
  const key = await deriveKey(privateKey, otherPublicKey);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(nonce) }, key, fromBase64(ciphertext));
  return new TextDecoder().decode(plain);
}
