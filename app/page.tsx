import Link from "next/link";
import SiteFrame from "./components/SiteFrame";

// Turn on once the demo video (made-up data) is recorded.
const SHOW_DEMO = false;

const FOUNDING_PRICE = "A$1,200";
const FIRST_WEEK_PRICE = "A$2,000";

const loop = [
  "On a call, you show me the job that eats your week.",
  "I build a rough working version while we’re still talking.",
  "Most agreed changes are finished that night. Everything in the agreed scope that’s in my hands is done within two business days of the session.",
  "At each check-in you click through it yourself, rather than watch me demo it.",
];

const builds = [
  {
    title: "Systems that run the work",
    body: "The admin, scheduling, reporting and hand-offs your team does by hand every week.",
  },
  {
    title: "Systems that bring work in",
    body: "Your website and what sits behind it: enquiry capture, follow-up, quoting and win-backs, so fewer leads go quiet.",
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
              Get my free review
            </Link>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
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
      {SHOW_DEMO && (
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
      )}
      <section className={`${sectionClass} bg-[#e8e1d5]`}>
        <div className="mx-auto max-w-[56rem]">
          <div>
            <h2 className={h2Class}>Who I am</h2>
            <p className="mt-4 text-lg leading-relaxed text-[#2f2c27]">
              I’m Zane, based in Melbourne. I’ve built over 50 websites, along with membership
              sites and all sorts of systems behind them.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-[#2f2c27]">
              Most recently I built Editorial Desk, a working publishing system, and designed the
              operating system for a labour hire business.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-[#2f2c27]">
              I work the way a forward-deployed engineer does: inside your business, building while
              we talk.
            </p>
          </div>
        </div>
      </section>
      <section className={sectionClass}>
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
      <section className={`${sectionClass} bg-[#e8e1d5]`}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>The first week: one job, built and in use</h2>
          <p className="mt-5 text-lg leading-relaxed text-[#2f2c27]">
            One week working beside your team, ending with a system you’re already using.
          </p>
          <ol className="mt-8 space-y-5">
            {loop.map((step, i) => (
              <li key={step} className="grid grid-cols-[2.5rem_1fr] gap-2">
                <span className="font-mono text-lg text-[#a7482f]">{i + 1}</span>
                <p className="text-lg leading-relaxed text-[#2f2c27]">{step}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 rounded-2xl border border-[#25231f]/15 bg-[#fbf8f2] p-6 sm:p-8">
            <p className="text-2xl font-semibold tracking-[-0.02em] text-[#1f1d19]">
              {FOUNDING_PRICE}, fixed price
            </p>
            <p className="mt-2 text-base leading-relaxed text-[#625e55]">
              {FOUNDING_PRICE} is the founding price for my first five clients. After that, the
              first week is {FIRST_WEEK_PRICE}.
            </p>
            <p className="mt-5 text-lg font-medium leading-relaxed text-[#1f1d19]">
              If I can’t show you a rough working version on our first call, you don’t pay.
            </p>
            <p className="mt-2 text-base leading-relaxed text-[#625e55]">
              When you book, we agree in writing which job we’re tackling and what the first
              version needs to do. If I show you that working on the call, the {FOUNDING_PRICE} is
              payable. If I can’t, you owe nothing.
            </p>
          </div>
          <p className="mt-8 text-base leading-relaxed text-[#625e55]">
            The week ends there. You keep the system, and you’re free to walk away. If you want
            more, we can scope the next build, and I can host and improve it on an optional
            monthly retainer.
          </p>
        </div>
      </section>
      <section className={sectionClass}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>Before you ask</h2>
          <dl className="mt-8 space-y-6">
            {questions.map((q) => (
              <div key={q.q}>
                <dt className="text-lg font-semibold text-[#1f1d19]">{q.q}</dt>
                <dd className="mt-1 text-lg leading-relaxed text-[#2f2c27]">{q.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className={`${sectionClass} bg-[#e8e1d5]`}>
        <div className="mx-auto max-w-[56rem]">
          <h2 className={h2Class}>Start with a free website and workflow review</h2>
          <p className="mt-5 text-lg leading-relaxed text-[#2f2c27]">
            Tell me about your business and the job that eats your week. If I can help, you get a
            five-minute video with:
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-lg text-[#2f2c27]">
            <li>The one fix I’d make first, and why</li>
            <li>One question that tells us both whether the first week is worth it for you</li>
          </ul>
          <p className="mt-6 text-base text-[#625e55]">
            I read every request and do 5 reviews a week. If yours isn’t something I can help
            with, I’ll tell you so rather than send a video.
          </p>
          <div className="mt-10">
            <Link href="/teardown" className={ctaClass}>
              Get my free review
            </Link>
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
