"use server";

import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/pipeline/security";
import { httpsUrl, uuid } from "@/lib/pipeline/input";
import {
  closeEntry, closeReasons, fridayOutcomes, goLive, markPaid, type FridayOutcome, paymentSent, retainerCheckIn, savePaymentLink, showPrototype,
  startRetainer, usageCheck, weekDone, type CloseReason,
} from "@/lib/pipeline/delivery";

const path = "/admin/pipeline";
function done(message: string, id?: string): never {
  redirect(`${path}?result=${encodeURIComponent(message)}${id ? "#" + id : ""}`);
}

export async function manageDelivery(form: FormData) {
  if (!await isAdmin()) redirect(path);
  const id = form.get("id");
  if (typeof id !== "string" || !uuid.test(id)) done("invalid");
  const op = form.get("op");
  const run = async (step: (id: string) => Promise<boolean>, ok: string): Promise<never> => {
    let changed: boolean;
    try {
      changed = await step(id);
    } catch {
      done("error", id);
    }
    done(changed ? ok : "unchanged", id);
  };

  switch (op) {
    case "prototype": return run(showPrototype, "prototype");
    case "payment-link": {
      const url = httpsUrl(form.get("payment_link"));
      if (!url) done("bad-payment-link", id);
      return run((id) => savePaymentLink(id, url), "payment-link");
    }
    case "payment-sent": return run(paymentSent, "payment-sent");
    case "paid": return run(markPaid, "paid");
    case "week-done": {
      const outcome = form.get("outcome");
      if (!fridayOutcomes.includes(outcome as FridayOutcome)) done("invalid", id);
      return run((id) => weekDone(id, outcome as FridayOutcome), "week-done");
    }
    case "go-live": return run(goLive, "go-live");
    case "check-2": return run((id) => usageCheck(id, 2), "check-done");
    case "check-4": return run((id) => usageCheck(id, 4), "check-done");
    case "retainer": return run(startRetainer, "retainer");
    case "retainer-check": return run(retainerCheckIn, "retainer-check");
    case "close": {
      const reason = form.get("reason");
      const note = form.get("note");
      if (!closeReasons.includes(reason as CloseReason) || (note !== null && typeof note !== "string")
        || (note?.length ?? 0) > 500) done("invalid", id);
      return run((id) => closeEntry(id, reason as CloseReason, (note ?? "").trim()), "closed");
    }
  }
  done("invalid", id);
}
