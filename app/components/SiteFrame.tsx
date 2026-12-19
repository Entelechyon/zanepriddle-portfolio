import Link from "next/link";

export default function SiteFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f2eee5] text-[#25231f]">
      <header className="border-b border-[#25231f]/15">
        <div className="mx-auto flex h-16 max-w-[56rem] items-center px-5 sm:px-8 lg:px-0">
          <Link
            href="/"
            className="text-[0.95rem] font-semibold tracking-[-0.02em] transition-colors hover:text-[#a7482f]"
          >
            Zane Priddle
          </Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-[#1f1d19] px-5 py-8 text-[#aaa59a] sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-[56rem] flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            Zane Priddle, Melbourne ·{" "}
            <a href="mailto:zane@zanepriddle.com" className="underline hover:text-[#f2eee5]">
              zane@zanepriddle.com
            </a>
          </p>
          <p>
            <Link href="/privacy" className="underline hover:text-[#f2eee5]">
              Privacy
            </Link>{" "}
            · © {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    </div>
  );
}
