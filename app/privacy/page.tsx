import type { Metadata } from "next";
import SiteFrame from "../components/SiteFrame";

export const metadata: Metadata = {
  title: "Privacy notice | Zane Priddle",
  alternates: { canonical: "/privacy" },
};

const h2 = "display mt-12 border-t-[1.5px] border-ink pt-4 text-2xl !leading-tight !tracking-[-0.02em]";
const p = "mt-3 text-lg leading-relaxed text-ink-soft";
const ul = "mt-3 list-disc space-y-2 pl-6 text-lg leading-relaxed text-ink-soft";

export default function PrivacyPage() {
  return (
    <SiteFrame>
      <section className="px-5 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[42rem]">
          <h1 className="display text-[clamp(2.25rem,5.5vw,3.75rem)] !leading-[0.98]">
            Privacy notice
          </h1>
          <p className={p}>
            This notice covers what happens to the details you send through this site. It’s run by
            Zane Priddle, Melbourne. Questions go to{" "}
            <a href="mailto:zane@zanepriddle.com" className="text-orange-text underline underline-offset-2 hover:text-ink">
              zane@zanepriddle.com
            </a>
            .
          </p>

          <h2 className={h2}>What I collect</h2>
          <ul className={ul}>
            <li>What you type into the review request form: name, email, website if you give one, and your answers about your business.</li>
            <li>Whether you ticked the box for occasional updates.</li>
            <li>Anything you send me afterwards, such as replies, screen recordings or access to your systems if we work together.</li>
            <li>Basic technical logs kept by my hosting provider, such as the time of a request.</li>
            <li>Public information about your business, such as your website and listings, which I look up to prepare your review.</li>
            <li>If we have a first session and you agree to it being recorded, the video and transcript of that call.</li>
          </ul>

          <h2 className={h2}>Why</h2>
          <ul className={ul}>
            <li>To decide whether I can help, prepare your review and reply to you.</li>
            <li>If we work together, to deliver and support what we agree.</li>
            <li>Only if you ticked the box, to send occasional updates. You can unsubscribe from any of them.</li>
          </ul>
          <p className={p}>I don’t sell your details, and I don’t add you to a list unless you ask.</p>

          <h2 className={h2}>Who else handles it</h2>
          <p className={p}>A few services process your details on my behalf:</p>
          <ul className={ul}>
            <li>Vercel hosts this site and its form.</li>
            <li>Resend delivers the emails the form sends.</li>
            <li>Kit holds the updates list, only if you opted in.</li>
            <li>A hosted database stores your request and where it’s up to.</li>
            <li>Anthropic’s AI (Claude) helps me research your business from public information, read your answers, and prepare your review or build.</li>
            <li>Recall.ai runs the notetaker on a recorded first session. It deletes its copy within 72 hours.</li>
          </ul>
          <p className={p}>
            Some of these services store data outside Australia, including in the United States.
          </p>

          <h2 className={h2}>Call recordings</h2>
          <p className={p}>
            I only record a first session if you agree at the start of the call. Recording doesn’t
            start until you do. The notetaker passes the transcript to Anthropic’s AI so I can draft
            your system live while we talk. I keep the video and transcript in my own private storage
            for 30 days, to check what we agreed and to write your handover, then delete them unless
            you agree to me keeping them longer. I won’t use any part of a recording in marketing
            without your separate written&nbsp;permission.
          </p>

          <h2 className={h2}>Your choices</h2>
          <p className={p}>
            You can ask to see, correct or delete what I hold about you by emailing
            zane@zanepriddle.com. I keep review requests only as long as they’re useful for our
            conversation and my business records. If you’re unhappy with how I’ve handled your
            details, tell me first. You can also contact the Office of the Australian Information
            Commissioner at oaic.gov.au.
          </p>

          <p className="mt-10 text-sm text-ink-mute">Last updated 19 December 2026.</p>
        </div>
      </section>
    </SiteFrame>
  );
}
