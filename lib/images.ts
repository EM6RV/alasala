import sharp from "sharp";
import { run, now } from "./db";
import { HttpError } from "./security";

export async function saveImage(input: Buffer, maxSize = 1200) {
  if (input.length > 3 * 1024 * 1024) throw new HttpError("الصورة أكبر من 3MB");
  let out;
  try {
    const meta = await sharp(input).metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw new Error();
    out = await sharp(input).rotate().resize(maxSize, maxSize, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new HttpError("الملف لازم يكون صورة JPG أو PNG أو WebP");
  }
  const r = await run("INSERT INTO asala_images(mime,data,width,height,created_at) VALUES('image/webp',?,?,?,?)", [out.data, out.info.width, out.info.height, now()]);
  return Number(r.lastInsertRowid);
}
