import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-5">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200/80">
        <FileQuestion className="mx-auto size-10 text-ink-500" />
        <h1 className="mt-3 text-lg font-semibold text-ink-900">페이지를 찾을 수 없습니다</h1>
        <p className="mt-1 text-sm text-ink-500">요청하신 페이지가 존재하지 않습니다.</p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          홈으로
        </Link>
      </div>
    </div>
  );
}
