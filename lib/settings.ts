import { unstable_cache, revalidateTag } from "next/cache";
import { one, run } from "./db";
import { DEFAULT_SITE, type Site } from "./content";

export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await one<{ value: string }>("SELECT value FROM asala_settings WHERE key=?", [key]);
  return r ? (JSON.parse(r.value) as T) : fallback;
}
export const writeSetting = (key: string, value: unknown) =>
  run("INSERT INTO asala_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [key, JSON.stringify(value)]);

export const readRate = () => readSetting<number>("usd_rate", 6);
export const readSite = async (): Promise<Site> => {
  const s = { ...DEFAULT_SITE, ...(await readSetting<Partial<Site>>("site", {})) };
  s.whatsapp ||= process.env.NEXT_PUBLIC_WHATSAPP || "218917069131";
  return s;
};

export const getRate = unstable_cache(readRate, ["asala-rate"], { tags: ["rate"], revalidate: 60 });
export const getSite = unstable_cache(readSite, ["asala-site"], { tags: ["site"], revalidate: 60 });

export const bust = (...tags: ("rate" | "site" | "catalog")[]) => tags.forEach((t) => revalidateTag(t, { expire: 0 }));
