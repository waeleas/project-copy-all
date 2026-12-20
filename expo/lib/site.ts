// The phone app shows the published trip program as it is; every screen and rule stays on the website.
export const SITE_URL = "https://project-copy-all.lovable.app";

const SITE_HOST = "project-copy-all.lovable.app";

/** Whether a page address belongs to the trip program, so it opens inside the app. */
export function isSiteUrl(url: string): boolean {
  if (url.startsWith("about:") || url.startsWith("blob:") || url.startsWith("data:")) return true;
  const match = /^https?:\/\/([^/?#:]+)/i.exec(url);
  return match?.[1]?.toLowerCase() === SITE_HOST;
}

/** A file name safe to save on the phone, keeping Arabic letters and the extension. */
export function safeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : "file";
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Decodes base64 text to bytes without relying on a browser-only global. */
export function base64ToBytes(base64: string): Uint8Array {
  const text = base64.replace(/[^A-Za-z0-9+/]/g, "");
  const length = Math.floor((text.length * 3) / 4);
  const bytes = new Uint8Array(length);
  let out = 0;
  for (let i = 0; i < text.length; i += 4) {
    const a = ALPHABET.indexOf(text.charAt(i));
    const b = ALPHABET.indexOf(text.charAt(i + 1));
    const c = i + 2 < text.length ? ALPHABET.indexOf(text.charAt(i + 2)) : -1;
    const d = i + 3 < text.length ? ALPHABET.indexOf(text.charAt(i + 3)) : -1;
    const chunk = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
    if (out < length) bytes[out++] = (chunk >> 16) & 255;
    if (c >= 0 && out < length) bytes[out++] = (chunk >> 8) & 255;
    if (d >= 0 && out < length) bytes[out++] = chunk & 255;
  }
  return bytes;
}
