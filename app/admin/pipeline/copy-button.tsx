"use client";

import { useState } from "react";

export function CopyButton({ text, className }: { text: string; className: string }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" className={className} onClick={() => {
    navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false));
  }}>{copied ? "Copied" : "Copy email text"}</button>;
}
