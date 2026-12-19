"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Arrow } from "./SiteFrame";

/** On phones, keeps the one primary action in reach once the hero button and
    the closing section are both off screen. */
export default function StickyCta() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const targets = [document.getElementById("hero-cta"), document.getElementById("review")].filter(
      (el): el is HTMLElement => !!el,
    );
    if (!targets.length) return;
    const seen = new Map<Element, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
      setShow(![...seen.values()].some(Boolean));
    });
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-20 border-t-[1.5px] border-ink bg-paper/95 p-3 backdrop-blur transition-transform ease-in-out sm:hidden ${
        show ? "translate-y-0 duration-300" : "translate-y-full duration-200"
      }`}
    >
      <Link href="/teardown" tabIndex={show ? 0 : -1} className="btn w-full">
        Get my free review <Arrow />
      </Link>
    </div>
  );
}
