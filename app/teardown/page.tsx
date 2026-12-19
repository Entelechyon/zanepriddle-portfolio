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
      <section className="px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto max-w-[40rem]">
          <h1 className="text-[clamp(2rem,5vw,3rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-[#1f1d19]">
            Request your free website and workflow review
          </h1>
          <p className="mt-4 text-lg text-[#3d3932]">
            A few quick questions, about two minutes. I read every request and do 5 reviews a week.
          </p>
          <TeardownForm />
        </div>
      </section>
    </SiteFrame>
  );
}
