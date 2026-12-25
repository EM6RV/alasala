"use client";
import { useState } from "react";
import { post } from "@/components/post";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="grid min-h-screen place-items-center bg-brown-dark p-4">
      <form className="card flex w-full max-w-sm flex-col gap-3 p-6" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError("");
        try { await post("/api/auth/login", Object.fromEntries(new FormData(e.currentTarget))); location.href = "/admin"; }
        catch (err) { setError((err as Error).message); setBusy(false); }
      }}>
        <img src="/assets/logo.jpg" alt="" width={80} height={80} className="mx-auto h-20 w-20 rounded-full object-cover" />
        <h1 className="text-center text-2xl font-bold text-brown">لوحة التحكم</h1>
        <label className="label">اسم المستخدم<input name="username" required autoComplete="username" className="field" dir="ltr" /></label>
        <label className="label">كلمة المرور<input name="password" type="password" required autoComplete="current-password" className="field" dir="ltr" /></label>
        {error && <p role="alert" className="font-semibold text-stamp">{error}</p>}
        <button className="btn btn-brown" disabled={busy}>دخول</button>
      </form>
    </main>
  );
}
