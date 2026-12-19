import type { Metadata } from "next";
import SiteFrame from "../components/SiteFrame";
import TeardownForm from "./TeardownForm";

export const metadata: Metadata = {
  title: "Request a free website and workflow review | Zane Priddle",
  alternates: { canonical: "/teardown" },
};

export default function TeardownPage() {
  return (
    <SiteFrame>
      <section className="px-5 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[42rem]">
          <p className="label text-orange-text">Free video review</p>
          <h1 className="display mt-5 text-[clamp(2.25rem,5.5vw,3.75rem)] !leading-[0.98]">
            Request your free website and workflow&nbsp;review
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-soft">
            Your details and three short answers, about two minutes. I read every request and do
            five reviews a week.
          </p>
          <ul className="label mt-6 flex flex-wrap gap-x-6 gap-y-2 border-y-[1.5px] border-ink py-3 !text-xs">
            <li>Free</li>
            <li>A five-minute video</li>
            <li>No call, no card</li>
          </ul>
          <TeardownForm />
        </div>
      </section>
    </SiteFrame>
  );
}
