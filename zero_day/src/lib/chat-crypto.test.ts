import { describe,expect,it } from "vitest";
import { decryptDirectMessage,encryptDirectMessage,getProtocolVersion } from "./chat-crypto";
const publicKeyBase64=async(key:CryptoKey)=>{
 const bytes=new Uint8Array(await crypto.subtle.exportKey("raw",key));
 let binary="";bytes.forEach(byte=>{binary+=String.fromCharCode(byte);});
 return btoa(binary);
};

describe("ZERO DAY direct-message cryptography",()=>{
 it("encrypts for a recipient and decrypts only with the matching ECDH identity",async()=>{
  const sender=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const recipient=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const senderPublic=await publicKeyBase64(sender.publicKey);
  const recipientPublic=await publicKeyBase64(recipient.publicKey);
  const envelope=await encryptDirectMessage("رسالة خاصة",sender.privateKey,recipientPublic);
  await expect(decryptDirectMessage(envelope.ciphertext,envelope.nonce,recipient.privateKey,senderPublic)).resolves.toBe("رسالة خاصة");
  await expect(decryptDirectMessage(envelope.ciphertext,envelope.nonce,sender.privateKey,recipientPublic)).resolves.toBe("رسالة خاصة");
  expect(getProtocolVersion()).toBe("ZD-E2EE-P256-v1");
 });
 it("rejects a wrong identity key",async()=>{
  const sender=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const recipient=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const wrong=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const senderPublic=Buffer.from(await crypto.subtle.exportKey("raw",sender.publicKey)).toString("base64");
  const recipientPublic=Buffer.from(await crypto.subtle.exportKey("raw",recipient.publicKey)).toString("base64");
  const envelope=await encryptDirectMessage("secret",sender.privateKey,recipientPublic);
  await expect(decryptDirectMessage(envelope.ciphertext,envelope.nonce,wrong.privateKey,senderPublic)).rejects.toBeDefined();
 });
});
