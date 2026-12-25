// رابط غير صحيح في المتغير ما لازمش يطيّح الموقع
export function siteUrl(): URL {
  for (const v of [process.env.NEXT_PUBLIC_SITE_URL, process.env.RENDER_EXTERNAL_URL]) {
    const s = v?.trim();
    if (!s) continue;
    try { return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch {}
  }
  return new URL("http://localhost:3000");
}
