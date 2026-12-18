import Link from "next/link";
import SiteFrame from "./components/SiteFrame";

// Placeholder until the first-week price is set. Replace the text, keep the brackets out.
const FIRST_WEEK_PRICE = "[PRICE TBC]";

const steps = [
  {
    title: "Free teardown.",
    body: "Send your site and the job that eats your week. You get a 10-minute video and a one-page write-up naming the three things to fix first.",
  },
  {
    title: "One paid week inside.",
    body: (
      <>
        At a fixed price of{" "}
        <mark className="rounded bg-[#f3d36b] px-1.5 py-0.5 font-mono text-[0.9em] text-[#1f1d19]">
          {FIRST_WEEK_PRICE}
        </mark>
        , I work beside your team. You describe a problem, and I show you a rough working
        version before the call ends. If it’s what you meant, it’s finished properly that night.
      </>
    ),
  },
  {
    title: "Build, then keep it running.",
    body: "I build the system that brings work in and the one that runs it. At each check-in you click through it yourself, not watch me demo it. Then I host and improve it on a monthly retainer.",
  },
];

const forYou = [
  "Want the problem solved, and will pay to have it solved",
  "Want one system that brings work in and one that runs it",
  "Want less manual work and less stress, not more tools to manage",
  "Are happy to have someone build inside your business, beside your team",
  "Judge by results, not slide decks, and want a straight “no” when a feature won’t fix the real problem",
];

const notForYou = [
  "Want it free, or plan to argue the price after agreeing to it",
  "Want a retainer with nothing working at the end of it",
  "Buy software and never use it",
  "Want advice with no build behind it",
];

const ctaClass =
  "inline-block rounded-full bg-[#a7482f] px-8 py-4 text-lg font-semibold text-[#fbf8f2] transition-colors hover:bg-[#25231f]";

export default function Home() {
  return (
    <SiteFrame>
      <section className="px-5 pb-16 pt-16 sm:px-8 sm:pt-24 lg:px-10">
        <div className="mx-auto max-w-[56rem]">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-[#a7482f]">
            Built-In Growth
          </p>
          <h1 className="mt-6 text-[clamp(2.4rem,6vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1f1d19]">
            I build the systems that bring work in and run it, so you make more money with less
            manual effort.
          </h1>
          <p className="mt-8 max-w-2xl text-xl leading-relaxed text-[#3d3932]">
            I work inside your business, beside your team, until it works. Then I keep it running.
          </p>
          <div className="mt-10">
            <Link href="/teardown" className={ctaClass}>
              Get my free teardown
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-[#25231f]/15 px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[56rem]">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#1f1d19]">How it works</h2>
          <ol className="mt-8 space-y-7">
            {steps.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-2">
                <span className="font-mono text-lg text-[#a7482f]">{i + 1}</span>
                <p className="text-lg leading-relaxed text-[#2f2c27]">
                  <strong className="font-semibold text-[#1f1d19]">{step.title}</strong>{" "}
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-base leading-relaxed text-[#625e55]">
            Small gaps get built on the call. Small changes take a few hours. Anything that touches
            how your business runs underneath gets scoped into the build first.
          </p>
        </div>
      </section>

      <section className="border-t border-[#25231f]/15 bg-[#e8e1d5] px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto grid max-w-[56rem] gap-10 sm:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold text-[#1f1d19]">This is for you if you:</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[#2f2c27]">
              {forYou.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-[#1f1d19]">It’s not for you if you:</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[#2f2c27]">
              {notForYou.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-t border-[#25231f]/15 px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[56rem]">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#1f1d19]">
            Get a free Built-In Growth teardown
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-[#2f2c27]">
            I look at how a stranger finds you and becomes a customer, and where your team is doing
            by hand what a system could do. You get:
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-lg text-[#2f2c27]">
            <li>A 10-minute video walking through your business as a customer sees it</li>
            <li>
              A one-page write-up of the three things to fix first, in order, with the rough payoff
              of each
            </li>
            <li>One quick win you can act on this week, without me</li>
            <li>
              A clear next step if you want the fixes built, and no follow-up chasing if you don’t
            </li>
          </ul>
          <p className="mt-6 text-base text-[#625e55]">
            I do 3 teardowns a week, first come, first served. If this week is full, you go on next
            week’s list.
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
