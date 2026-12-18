"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const inputClass =
  "mt-2 w-full rounded-lg border border-[#25231f]/25 bg-[#fbf8f2] px-4 py-3 text-base text-[#1f1d19] focus:border-[#a7482f] focus:outline-none";
const labelClass = "block text-base font-medium text-[#1f1d19]";

export default function TeardownForm() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previous = useRef<{ input: string; id: string } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const input = JSON.stringify(data);
    if (previous.current?.input !== input) previous.current = { input, id: crypto.randomUUID() };
    try {
      const res = await fetch("/api/teardown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, requestId: previous.current.id }),
      });
      if (!res.ok) {
        if (res.status === 409) previous.current = null;
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Something went wrong.");
      }
      router.push("/thanks");
    } catch (err) {
      setError(
        `${err instanceof Error ? err.message : "Something went wrong."} You can also email zane@zanepriddle.com.`,
      );
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-10 space-y-7">
      <div className="grid gap-7 sm:grid-cols-2">
        <label className={labelClass}>
          Your name
          <input name="name" required autoComplete="name" className={inputClass} />
        </label>
        <label className={labelClass}>
          Your email
          <input name="email" type="email" required autoComplete="email" className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Your website <span className="font-normal text-[#625e55]">(optional)</span>
        <input name="website" placeholder="example.com" autoComplete="url" className={inputClass} />
      </label>
      <label className={labelClass}>
        What you sell, and roughly to whom
        <textarea name="sell" required rows={2} className={inputClass} />
      </label>
      <label className={labelClass}>
        The one job that costs you the most time or money
        <span className="mt-1 block text-sm font-normal text-[#625e55]">
          For example: quotes that take forever, enquiries that go cold, or the same details typed
          into three places.
        </span>
        <textarea name="task" required rows={2} className={inputClass} />
      </label>
      <label className={labelClass}>
        Where new customers come from today
        <textarea name="source" required rows={2} className={inputClass} />
      </label>
      <label className="flex items-start gap-3 text-base text-[#1f1d19]">
        <input
          type="checkbox"
          name="updates"
          value="yes"
          className="mt-1 h-5 w-5 shrink-0 accent-[#a7482f]"
        />
        <span>
          Send me the occasional note on systems that save time. Optional, and you can unsubscribe any time.
        </span>
      </label>
      {/* Spam trap: hidden from people, filled in by bots. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <p className="text-sm text-[#625e55]">
        I use your answers only to prepare your teardown.{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-[#a7482f]">
          Privacy notice
        </Link>
      </p>
      {error && (
        <p role="alert" className="text-base text-[#a7482f]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="rounded-full bg-[#a7482f] px-8 py-4 text-lg font-semibold text-[#fbf8f2] transition-colors hover:bg-[#25231f] disabled:opacity-60"
      >
        {sending ? "Sending…" : "Send my request"}
      </button>
    </form>
  );
}
