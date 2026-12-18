import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pipeline | Zane Priddle",
  robots: { index: false, follow: false },
};

export default function PipelineLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f2eee5] text-[#25231f]">
      <header className="border-b border-[#25231f]/15">
        <div className="mx-auto flex h-14 max-w-[64rem] items-center justify-between px-5">
          <Link href="/pipeline" className="font-semibold tracking-[-0.02em] hover:text-[#a7482f]">
            Pipeline
          </Link>
          <span className="text-sm text-[#6b665c]">Built-In Growth · private</span>
        </div>
      </header>
      <main className="mx-auto max-w-[64rem] px-5 py-8">{children}</main>
    </div>
  );
}
