import Link from "next/link";
import SiteFrame, { Arrow } from "./components/SiteFrame";

// Turn on once the demo video (made-up data) is recorded.
const SHOW_DEMO = false;

const FOUNDING_PRICE = "A$1,200";
const FIRST_WEEK_PRICE = "A$2,000";

const timeline = [
  { when: "Free", what: "A five-minute video review" },
  { when: "Paid week · first call", what: "A rough working version" },
  { when: "That night", what: "Most agreed changes finished" },
  { when: "Within two business days", what: "The rest of the agreed build, done" },
];

const loop = [
  "On a call, you show me the job that eats your week.",
  "I build a rough working version while we’re still talking.",
  "Most agreed changes are finished that night. I’ll finish the agreed work I control within two business days of our call.",
  "At each check-in you click through it yourself, rather than watch me demo it.",
];

const goodFit = [
  "You have a job that eats hours every week and want it handled",
  "You’d rather see something working than read a plan",
  "You’re happy for someone to build inside your business, beside your team",
  "You want a straight “no” when a feature won’t fix the real problem",
];

const notAFit = [
  "You mainly want advice or a strategy deck rather than something built",
  "You’re looking for the lowest price above everything else",
  "You need a large platform rebuild rather than a working system in a week",
  "You only want your website to look nicer, with nothing new working behind it",
];

const questions = [
  {
    q: "Who owns what you build?",
    a: "You do. It’s built in your own accounts and stays yours whether or not we keep working together.",
  },
  {
    q: "Will it work with the tools I already use?",
    a: "Usually, yes. I build around the tools your team already uses, and I’ll tell you up front if something needs to change.",
  },
  {
    q: "Do you build websites?",
    a: "Yes, when the site is part of the fix: it captures enquiries, takes bookings or sends quotes. A new look on its own, with nothing working behind it, isn’t what I do.",
  },
  {
    q: "What does the retainer cost, and can I stop?",
    a: "It’s optional. If you want one, it’s priced once we both know what’s worth running, and you can stop at any time. Without it, the system is still yours.",
  },
];

const wrap = "mx-auto max-w-[77.5rem] px-5 sm:px-8";
const body = "text-lg leading-relaxed text-ink-soft";

/** A numbered section: a ruled label on the left, the content on the right. */
function Section({
  id,
  number,
  label,
  dark = false,
  children,
}: {
  id?: string;
  number?: string;
  label: string;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={dark ? "mt-14 bg-ink py-16 text-paper sm:mt-28 sm:py-24" : "pt-14 sm:pt-28"}>
      <div className={`${wrap} grid gap-x-12 gap-y-8 lg:grid-cols-[13rem_minmax(0,1fr)]`}>
        <p className={`label self-start border-t-[1.5px] pt-3.5 ${dark ? "border-paper text-orange-soft" : "border-ink"}`}>
          {number ? `${number} / ${label}` : label}
        </p>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

function Ticked({ delay }: { delay: number }) {
  return (
    <svg aria-hidden="true" className="shrink-0" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="1" y="1" width="18" height="18" stroke="var(--ink)" strokeWidth="1.5" />
      <path className="tick-draw" style={{ "--d": `${delay}ms` } as React.CSSProperties} d="M4.5 10.5l3.5 3.5 7.5-8" stroke="var(--orange-text)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** The example job sheet in the hero: the service, shown instead of described. */
function JobSheet() {
  return (
    <div className="relative pb-7" aria-label="Example job sheet">
      <div className="sheet -rotate-[1.6deg] px-6 pb-40 pt-7 sm:px-7 sm:pb-32 shadow-[10px_10px_0_rgb(21_20_15/0.12)]">
        <div className="flex justify-between gap-3 border-b-[1.5px] border-ink pb-3">
          <span className="label">Job sheet</span>
          <span className="label text-ink-mute">Example</span>
        </div>
        <p className="label mt-4 !text-xs text-ink-mute">The job that eats the week</p>
        <p className="display mt-1.5 text-2xl !leading-tight !tracking-[-0.02em]">Quote requests sit in the inbox until&nbsp;Friday.</p>
        <ul className="stagger mt-4" style={{ "--d": "250ms" } as React.CSSProperties}>
          <li className="flex items-center gap-3 border-t border-rule py-2.5" style={{ "--i": 0 } as React.CSSProperties}>
            <Ticked delay={700} /> New enquiry sorted, reply drafted
          </li>
          <li className="flex items-center gap-3 border-t border-rule py-2.5" style={{ "--i": 1 } as React.CSSProperties}>
            <Ticked delay={1000} /> No reply in two business days: follow up
          </li>
          <li className="flex items-center gap-3 border-t border-rule py-2.5" style={{ "--i": 2 } as React.CSSProperties}>
            <svg aria-hidden="true" className="shrink-0" width="20" height="20" viewBox="0 0 20 20" fill="none">
              <rect x="1" y="1" width="18" height="18" stroke="var(--ink)" strokeWidth="1.5" />
            </svg>
            Complaint goes straight to the owner
          </li>
        </ul>
      </div>
      <div className="absolute -right-1 bottom-0 w-[min(19rem,80%)] rotate-[1.2deg] rounded-[10px] bg-ink px-5 py-4 text-paper shadow-[0_24px_48px_-16px_rgb(21_20_15/0.5)] sm:-right-2">
        <p className="label flex items-center gap-2.5 !text-xs text-orange-soft">
          <span className="live-dot" /> Building on the call
        </p>
        <p className="display mt-2.5 text-[2.5rem]">2 of 3</p>
        <p className="mt-1 text-sm text-[#bdb8aa]">checks passed · still to fix: complaint routing</p>
        <div className="mt-3.5 h-2 overflow-hidden rounded bg-[#34322a]">
          <div className="bar-fill h-full w-2/3 bg-orange" style={{ "--d": "1100ms" } as React.CSSProperties} />
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <SiteFrame nav stickyCta>
      <section className={`${wrap} grid items-center gap-10 pb-14 pt-12 sm:gap-14 sm:pb-20 sm:pt-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]`}>
        <div className="min-w-0">
          <p className="label text-orange-text">The Built-In Growth System</p>
          <h1 className="display mt-6 text-[clamp(2.75rem,6vw,5.5rem)] !leading-[0.98]">Show me the job that eats your week.</h1>
          <p className="display mt-5 text-[clamp(1.4rem,2.6vw,2.25rem)] !font-bold !leading-[1.25] !tracking-[-0.02em]">
            <span className="mark">I’ll build the system that does&nbsp;it.</span>
          </p>
          <p className="mt-7 max-w-[35rem] text-[1.1875rem] leading-relaxed text-ink-soft">
            I build working systems inside your business: the ones that run the work, and the ones
            that bring it in. If I can help, I’ll send a free five-minute video showing what I’d fix
            first. If you book a paid week, I’ll build the first version with you <span className="whitespace-nowrap">on our call.</span>
          </p>
          <div id="hero-cta" className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <Link href="/teardown" className="btn btn-lift min-h-[3.75rem] px-7 text-lg">
              Get my free review <Arrow />
            </Link>
            <p className="label !text-xs leading-relaxed text-ink-soft">
              Free · a five-minute video
              <br />
              No call, no card
            </p>
          </div>
        </div>
        <JobSheet />
      </section>

      <section aria-label="What happens when" className="bg-ink text-paper">
        <ol className={`${wrap} grid gap-x-8 gap-y-4 py-6 sm:grid-cols-2 lg:grid-cols-4`}>
          {timeline.map((t) => (
            <li key={t.when}>
              <span className="label mb-1 block !text-xs text-orange-soft">{t.when}</span>
              {t.what}
            </li>
          ))}
        </ol>
      </section>

      {/* The demo video sits straight under the hero, with the one button below
          it. Needs public/demo.mp4 and public/demo-poster.jpg before SHOW_DEMO
          is switched on. */}
      {SHOW_DEMO && (
        <Section id="demo" label="See one working">
          <h2 className="display text-[clamp(2rem,4vw,3.5rem)] !leading-[0.98] !tracking-[-0.04em]">See one working</h2>
          <div className="relative mt-7 aspect-video overflow-hidden rounded border-[1.5px] border-ink bg-ink shadow-[12px_12px_0_var(--orange)]">
            <video className="h-full w-full" controls preload="none" playsInline poster="/demo-poster.jpg" src="/demo.mp4">
              A short walkthrough of a working system, using made-up data.
            </video>
            <p className="label pointer-events-none absolute right-4 top-3.5 rounded-sm bg-ink/75 px-2 py-1 !text-xs text-paper">
              90 seconds · made-up data
            </p>
          </div>
          <div className="mt-9">
            <Link href="/teardown" className="btn min-h-[3.75rem] px-7 text-lg">
              Get my free review <Arrow className="text-orange" />
            </Link>
          </div>
        </Section>
      )}

      <Section id="build" number="01" label="What I build">
        <h2 className="sr-only">What I build</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="sheet reveal flex flex-col justify-between gap-6 p-6 sm:gap-14 sm:p-9">
            <svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" fill="none" stroke="var(--ink)" strokeWidth="2">
              <circle cx="28" cy="28" r="10" />
              <circle cx="28" cy="28" r="22" strokeDasharray="6 7" />
              <circle cx="28" cy="28" r="2.5" fill="var(--orange)" stroke="none" />
            </svg>
            <div>
              <h3 className="display text-[2.125rem] !leading-[1.02]">Systems that run the work</h3>
              <p className={`mt-3.5 ${body}`}>
                The admin, scheduling, reporting and hand-offs your team does by hand every week.
              </p>
            </div>
          </div>
          <div className="sheet reveal flex flex-col justify-between gap-6 !bg-orange p-6 sm:gap-14 sm:p-9">
            <svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round">
              <path d="M4 28h34M28 16l12 12-12 12" />
              <path d="M50 8v40" />
            </svg>
            <div>
              <h3 className="display text-[2.125rem] !leading-[1.02]">Systems that bring work in</h3>
              <p className="mt-3.5 text-lg leading-relaxed">
                Your website and what sits behind it: enquiry capture, follow-up, quoting and
                win-backs, so fewer leads go quiet.
              </p>
            </div>
          </div>
        </div>
      </Section>

      <Section number="02" label="Who I am">
        <h2 className="sr-only">Who I am</h2>
        <p className="display reveal text-[clamp(1.75rem,3.2vw,2.75rem)] !font-bold !leading-[1.12] !tracking-[-0.03em]">
          I’m Zane, based in Melbourne. I’ve built a lot of websites, along with membership sites and
          all sorts of systems behind them.
        </p>
        <div className={`mt-8 grid gap-x-12 gap-y-5 md:grid-cols-2 ${body}`}>
          <p>
            Most recently I built Editorial Desk, a working publishing system, and designed the
            operating system for a labour hire business.
          </p>
          <p>
            I work the way a forward-deployed engineer does: inside your business, building while
            we talk.
          </p>
        </div>
      </Section>

      <Section number="03" label="Fit">
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          <div>
            <h2 className="display text-[1.75rem] !tracking-[-0.02em]">A good fit if:</h2>
            <ul className="mt-5 text-[1.0625rem] leading-normal">
              {goodFit.map((item) => (
                <li key={item} className="tick-row">
                  <svg aria-hidden="true" className="mt-0.5 shrink-0" width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <rect x="1" y="1" width="18" height="18" fill="var(--ink)" />
                    <path d="M5 10.5l3.2 3.2L15 6.5" stroke="var(--orange)" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="text-ink-mute">
            <h2 className="display text-[1.75rem] !tracking-[-0.02em]">Probably not a fit if:</h2>
            <ul className="mt-5 text-[1.0625rem] leading-normal">
              {notAFit.map((item) => (
                <li key={item} className="tick-row">
                  <svg aria-hidden="true" className="mt-0.5 shrink-0" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="1" y="1" width="18" height="18" />
                    <path d="M6 6l8 8M14 6l-8 8" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="week" number="04" label="The first week" dark>
        <h2 className="display text-[clamp(2.25rem,5vw,4.5rem)] !leading-[0.96] !tracking-[-0.04em]">
          The first week: one job, built and in use
        </h2>
        <p className="mt-6 text-xl leading-normal text-[#cfcabc]">
          One week working beside your team, ending with a system you’re already using.
        </p>
        <ol className="mt-14 grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
          {loop.map((step, i) => (
            <li key={step} className="reveal border-t-[1.5px] border-orange pt-4">
              <span className="display block text-[4rem] text-orange">{i + 1}</span>
              <p className="mt-4 text-[1.0625rem] leading-normal">{step}</p>
            </li>
          ))}
        </ol>
        <div className="mt-16 flex flex-wrap items-center gap-8 rounded bg-paper p-7 text-ink sm:p-10">
          <div className="min-w-0 flex-[1.2_1_22rem]">
            <p className="display text-[clamp(2.75rem,4.6vw,4rem)] !leading-[0.95] !tracking-[-0.05em]">
              {FOUNDING_PRICE}
              <span className="whitespace-nowrap text-[0.34em] !font-bold tracking-[-0.01em]">, fixed price</span>
            </p>
            <p className="mt-4 max-w-[26rem] leading-relaxed text-ink-soft">
              {FOUNDING_PRICE} is the founding price for my first five clients. After that, the
              first week is {FIRST_WEEK_PRICE}.
            </p>
          </div>
          <div className="stamp min-w-0 flex-[1_1_19rem] px-6 py-6">
            <p className="display text-2xl !leading-[1.2] !tracking-[-0.02em] text-orange-text">
              If I can’t show you a rough working version on our first call, you don’t pay.
            </p>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
              When you book, we agree in writing which job we’re tackling and what the first
              version needs to do. If I show you that working on the call, the {FOUNDING_PRICE} is
              payable. If I can’t, you owe nothing.
            </p>
          </div>
        </div>
        <p className="mt-7 max-w-[47.5rem] leading-relaxed text-[#bdb8aa]">
          The week ends there. You keep the system, and you’re free to walk away. If you want
          more, we can scope the next build, and I can host and improve it on an optional
          monthly retainer.
        </p>
      </Section>

      <Section id="faq" number="05" label="Before you ask">
        <h2 className="sr-only">Before you ask</h2>
        <dl>
          {questions.map((q, i) => (
            <div key={q.q} className={`grid gap-x-10 gap-y-2 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] ${i ? "border-t border-rule" : "pt-0"}`}>
              <dt className="display text-2xl !font-bold !leading-[1.2] !tracking-[-0.02em]">{q.q}</dt>
              <dd className="text-[1.0625rem] leading-relaxed text-ink-soft">{q.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <section id="review" className={`${wrap} pb-16 pt-14 sm:pb-24 sm:pt-28`}>
        <div className="sheet !bg-orange p-7 shadow-[12px_12px_0_var(--ink)] sm:p-12 lg:p-[4.5rem]">
          <h2 className="display max-w-[56rem] text-[clamp(2.25rem,5.4vw,5rem)] !leading-[0.95] !tracking-[-0.045em]">
            Start with a free website and workflow&nbsp;review
          </h2>
          <div className="mt-9 flex flex-wrap items-end gap-x-14 gap-y-8">
            <div className="min-w-0 flex-[2_1_27rem] text-lg leading-normal">
              <p>
                Tell me about your business and the job that eats your week. If I can help, I’ll
                send you a five-minute video covering:
              </p>
              <ul className="mt-3.5 list-disc space-y-1 pl-5 font-semibold">
                <li>The one fix I’d make first, and why.</li>
                <li>Three other improvements I’d recommend for your&nbsp;business.</li>
                <li>What we could realistically build together in one week.</li>
              </ul>
              <p className="mt-5 text-[0.9375rem]">
                I read every request and do five reviews a week. If I don’t think I can help, I’ll
                tell you.
              </p>
            </div>
            <Link href="/teardown" className="btn min-h-[4rem] shrink-0 px-8 text-[1.1875rem]">
              Get my free review <Arrow className="text-orange" />
            </Link>
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
