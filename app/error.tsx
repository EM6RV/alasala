"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-[70vh] place-items-center p-6 text-center">
      <div className="card max-w-md p-8">
        <span className="stamp text-2xl">عطل</span>
        <h1 className="mt-4 text-3xl font-bold text-brown">صار خلل بسيط</h1>
        <p className="mt-2">جرّب مرة ثانية بعد شوية.</p>
        <button className="btn btn-brown mt-6" onClick={reset}>حاول مرة ثانية</button>
      </div>
    </main>
  );
}
