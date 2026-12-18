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
      <section className="px-5 py-16 sm:px-8 sm:py-24 lg:px-10">
        <div className="mx-auto max-w-[40rem]">
          <h1 className="text-[clamp(2rem,5vw,3rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-[#1f1d19]">
            Thanks, I’ve got your request.
          </h1>
          <p className="mt-6 text-lg text-[#3d3932]">Here’s what happens next:</p>
          <ol className="mt-4 list-decimal space-y-3 pl-6 text-lg leading-relaxed text-[#2f2c27]">
            <li>I read every request. Within 2 working days, I’ll email to say whether I can help and which week your teardown is in.</li>
            <li>That week, you’ll get a five-minute video: the one fix I’d make first, and one question for you.</li>
            <li>
              If you want it built, reply and we’ll book your first week. If not, keep the video and
              use it.
            </li>
          </ol>
          <Link href="/" className="mt-10 inline-block text-base font-medium text-[#8e3c28] underline underline-offset-4">
            Back to the home page
          </Link>
        </div>
      </section>
    </SiteFrame>
  );
}
