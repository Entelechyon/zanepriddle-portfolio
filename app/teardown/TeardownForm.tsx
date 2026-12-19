"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const inputClass = "field";
const labelClass = "block text-base font-semibold text-ink";
const hintClass = "mt-1 block text-sm font-normal text-ink-mute";

const messages: Record<string, string> = {
  name: "Add your name so I know who to reply to.",
  email: "That email doesn’t look right. Check for a typo.",
  sell: "A line on what you sell is enough.",
  task: "Tell me the one job, even roughly.",
  source: "A rough answer is fine, like “word of mouth”.",
};

export default function TeardownForm() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [problems, setProblems] = useState<Record<string, string>>({});

  // Each answer is checked as you leave it, not all at once at the end.
  function check(event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const field = event.currentTarget;
    if (!(field.name in messages)) return;
    const bad = !field.validity.valid;
    setProblems((now) => {
      if (!bad && !(field.name in now)) return now;
      const next = { ...now };
      if (bad) next[field.name] = messages[field.name];
      else delete next[field.name];
      return next;
    });
  }
  const field = (name: string) => ({
    name,
    className: inputClass,
    onBlur: check,
    "aria-invalid": name in problems || undefined,
    "aria-describedby": name in problems ? `${name}-problem` : undefined,
  });
  const problem = (name: string) =>
    name in problems && (
      <span id={`${name}-problem`} className="mt-1.5 block text-sm font-semibold text-orange-text">
        {problems[name]}
      </span>
    );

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
          <input {...field("name")} required autoComplete="name" />
          {problem("name")}
        </label>
        <label className={labelClass}>
          Your email
          <input {...field("email")} type="email" required autoComplete="email" inputMode="email" />
          {problem("email")}
        </label>
      </div>
      <label className={labelClass}>
        Your website <span className="font-normal text-ink-mute">(optional)</span>
        <input name="website" placeholder="example.com" autoComplete="url" className={inputClass} />
      </label>
      <label className={labelClass}>
        What you sell, and roughly to whom
        <textarea {...field("sell")} required rows={2} />
        {problem("sell")}
      </label>
      <label className={labelClass}>
        The one job that costs you the most time or money
        <span className={hintClass}>
          For example: quotes that take forever, enquiries that go cold, or the same details typed
          into three places.
        </span>
        <textarea {...field("task")} required rows={2} />
        {problem("task")}
      </label>
      <label className={labelClass}>
        Where new customers come from today
        <textarea {...field("source")} required rows={2} />
        {problem("source")}
      </label>
      <label className="flex items-start gap-3 text-base text-ink">
        <input
          type="checkbox"
          name="updates"
          value="yes"
          className="mt-0.5 h-6 w-6 shrink-0 accent-[#15140f]"
        />
        <span>
          Send me the occasional note on systems that save time. Optional, and you can unsubscribe any time.
        </span>
      </label>
      {/* Spam trap: hidden from people, filled in by bots. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <p className="text-sm text-ink-mute">
        I use your answers only to prepare your review.{" "}
        <Link href="/privacy" className="text-orange-text underline underline-offset-2 hover:text-ink">
          Privacy notice
        </Link>
      </p>
      {error && (
        <p role="alert" className="sheet border-orange-text px-4 py-3 text-base font-semibold text-orange-text">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="btn btn-lift min-h-[3.75rem] w-full px-7 text-lg sm:w-auto"
      >
        {sending ? "Sending…" : "Send my request"}
      </button>
    </form>
  );
}
