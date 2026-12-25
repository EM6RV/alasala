import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div className="card max-w-md p-10">
        <span className="stamp text-2xl">مفقود</span>
        <h1 className="mt-4 text-5xl font-bold text-brown">404</h1>
        <p className="mt-2">الصفحة هذي مش على الرف. يمكن استعارها حد وما رجعهاش.</p>
        <Link href="/" className="btn btn-brown mt-6">ارجع للمكتبة</Link>
      </div>
    </main>
  );
}
