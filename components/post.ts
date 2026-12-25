export async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = await r?.json().catch(() => null);
  if (!r?.ok) throw new Error(data?.error ?? "تعذر الاتصال، حاول مرة ثانية");
  return data as T;
}
