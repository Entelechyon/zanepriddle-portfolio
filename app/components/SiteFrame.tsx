import Link from "next/link";
import StickyCta from "./StickyCta";

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

const navLink = "label py-3 text-ink no-underline transition-colors hover:text-orange-text";

export default function SiteFrame({
  children,
  nav = false,
  stickyCta = false,
}: {
  children: React.ReactNode;
  /** Section links and the review button, for the home page. */
  nav?: boolean;
  /** Keeps the one primary action in reach on phones. */
  stickyCta?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b-[1.5px] border-ink bg-paper/90 backdrop-blur">
        <div className="mx-auto flex min-h-[4.25rem] max-w-[77.5rem] flex-wrap items-center justify-between gap-x-6 px-5 sm:px-8">
          <Link href="/" className="display text-xl !tracking-[-0.02em] transition-colors hover:text-orange-text">
            Zane Priddle
          </Link>
          {nav && (
            <nav aria-label="Sections" className="flex items-center gap-7">
              <a href="#build" className={`${navLink} hidden md:block`}>What I build</a>
              <a href="#week" className={`${navLink} hidden md:block`}>The first week</a>
              <a href="#faq" className={`${navLink} hidden md:block`}>Questions</a>
              <Link href="/teardown" className="btn btn-sm hidden sm:inline-flex">
                Get my free review
              </Link>
            </nav>
          )}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className={`border-t-[1.5px] border-ink ${stickyCta ? "pb-[4.5rem] sm:pb-0" : ""}`}>
        <div className="mx-auto flex max-w-[77.5rem] flex-col gap-2 px-5 py-7 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            Zane Priddle, Melbourne <span className="max-[430px]:hidden">·</span>{" "}
            <a href="mailto:zane@zanepriddle.com" className="max-[430px]:block text-orange-text underline underline-offset-2 hover:text-ink">
              zane@zanepriddle.com
            </a>
          </p>
          <p>
            <Link href="/privacy" className="text-orange-text underline underline-offset-2 hover:text-ink">
              Privacy
            </Link>{" "}
            · © {new Date().getFullYear()}
          </p>
        </div>
      </footer>
      {stickyCta && <StickyCta />}
    </div>
  );
}
