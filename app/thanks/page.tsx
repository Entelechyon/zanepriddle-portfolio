import type { Metadata } from "next";
import Link from "next/link";
import SiteFrame from "../components/SiteFrame";

export const metadata: Metadata = {
  title: "Thanks | Zane Priddle",
  robots: { index: false, follow: false },
};

export default function ThanksPage() {
  return (
    <SiteFrame>
      <section className="px-5 py-14 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-[42rem]">
          <p className="label flex items-center gap-3 text-orange-text">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
              <rect x="1" y="1" width="18" height="18" fill="var(--ink)" />
              <path className="tick-draw" d="M5 10.5l3.2 3.2L15 6.5" stroke="var(--orange)" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            Request received
          </p>
          <h1 className="display mt-5 text-[clamp(2.25rem,5.5vw,3.75rem)] !leading-[0.98]">
            Thanks, I’ve got your request.
          </h1>
          <p className="mt-7 text-lg text-ink-soft">Here’s what happens next:</p>
          <ol className="stagger mt-4 text-lg leading-relaxed">
            {[
              "I read every request. Within 2 working days, I’ll email to say whether I can help and which week your review is in.",
              "If I can help, that week you’ll get a five-minute video: the one fix I’d make first, three other improvements I’d recommend, and what we could realistically build together in one week.",
              "If you want it built, reply and we’ll book your first week. If not, keep the video and use it.",
            ].map((step, i) => (
              <li key={i} className="grid grid-cols-[3rem_1fr] border-t border-rule py-5" style={{ "--i": i } as React.CSSProperties}>
                <span className="display text-3xl text-orange-text">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <Link href="/" className="btn btn-ghost mt-8">
            Back to the home page
          </Link>
        </div>
      </section>
    </SiteFrame>
  );
}
