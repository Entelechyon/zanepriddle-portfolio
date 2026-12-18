import Link from "next/link";
import SiteFrame from "./components/SiteFrame";

const FOUNDING_PRICE = "A$1,200";
const FIRST_WEEK_PRICE = "A$2,000";

const loop = [
  "On a call, you show me the job that eats your week.",
  "I build a rough working version while we’re still talking.",
  "Most changes are finished that night, and all of them within two days.",
  "At each check-in you click through it yourself, rather than watch me demo it.",
];

const builds = [
  {
    title: "Systems that run the work",
    body: "The admin, scheduling, reporting and hand-offs your team does by hand every week.",
  },
  {
    title: "Systems that bring work in",
    body: "Enquiry capture, follow-up, quoting and win-backs, so fewer leads go quiet.",
  },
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
];

const ctaClass =
  "inline-block rounded-full bg-[#a7482f] px-8 py-4 text-lg font-semibold text-[#fbf8f2] transition-colors hover:bg-[#25231f]";

const sectionClass = "border-t border-[#25231f]/15 px-5 py-16 sm:px-8 lg:px-10";
const h2Class = "text-3xl font-semibold tracking-[-0.03em] text-[#1f1d19]";

export default function Home() {
  return (
    <SiteFrame>
      <section className="px-5 pb-16 pt-16 sm:px-8 sm:pt-24 lg:px-10">
        <div className="mx-auto max-w-[56rem]">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-[#a7482f]">
            Built-In Growth
          </p>
          <h1 className="mt-6 text-[clamp(2.4rem,6vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1f1d19]">
            Show me the job that eats your week. I’ll build the system that does it.
          </h1>
          <p className="mt-8 max-w-2xl text-xl leading-relaxed text-[#3d3932]">
            I build working systems inside your business: the ones that run the work, and the ones
            that bring it in. You see a rough version on our first call.
          </p>
          <div className="mt-10">
            <Link href="/teardown" className={ctaClass}>
              Get my free teardown
            </Link>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>The first week: {FOUNDING_PRICE}, fixed price</h2>
          <p className="mt-5 text-lg leading-relaxed text-[#2f2c27]">
            One week working beside your team, ending with a system you’re already using.
          </p>
          <p className="mt-3 text-base leading-relaxed text-[#625e55]">
            {FOUNDING_PRICE} is the founding price for my first five clients. After that, the first
            week is {FIRST_WEEK_PRICE}.
          </p>
          <ol className="mt-8 space-y-5">
            {loop.map((step, i) => (
              <li key={step} className="grid grid-cols-[2.5rem_1fr] gap-2">
                <span className="font-mono text-lg text-[#a7482f]">{i + 1}</span>
                <p className="text-lg leading-relaxed text-[#2f2c27]">{step}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-base leading-relaxed text-[#625e55]">
            After the first week, we build out whatever’s worth building next. Then I host and
            improve it on a monthly retainer.
          </p>
        </div>
      </section>

      <section className={`${sectionClass} bg-[#e8e1d5]`}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>What I build</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            {builds.map((b) => (
              <div key={b.title}>
                <h3 className="text-xl font-semibold text-[#1f1d19]">{b.title}</h3>
                <p className="mt-2 text-lg leading-relaxed text-[#2f2c27]">{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>See one working</h2>
          {/* Placeholder until the demo (made-up data) is recorded. */}
          <div className="mt-6 flex aspect-video items-center justify-center rounded-2xl border-2 border-dashed border-[#25231f]/30 bg-[#fbf8f2] p-6 text-center">
            <p className="font-mono text-sm text-[#625e55]">
              [DEMO VIDEO GOES HERE: a short walkthrough of a working system, using made-up data]
            </p>
          </div>
        </div>
      </section>

      <section className={`${sectionClass} bg-[#e8e1d5]`}>
        <div className="mx-auto grid max-w-[56rem] gap-10 sm:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold text-[#1f1d19]">A good fit if:</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[#2f2c27]">
              {goodFit.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-[#1f1d19]">Probably not a fit if:</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[#2f2c27]">
              {notAFit.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>Start with a free teardown</h2>
          <p className="mt-5 text-lg leading-relaxed text-[#2f2c27]">
            Tell me about your business and the job that eats your week. If I can help, you get a
            five-minute video with:
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-lg text-[#2f2c27]">
            <li>The one fix I’d make first, and why</li>
            <li>One question that tells us both whether the first week is worth it for you</li>
          </ul>
          <p className="mt-6 text-base text-[#625e55]">
            I read every request and do 3 teardowns a week. If yours isn’t something I can help
            with, I’ll tell you so rather than send a video.
          </p>
          <div className="mt-10">
            <Link href="/teardown" className={ctaClass}>
              Get my free teardown
            </Link>
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
