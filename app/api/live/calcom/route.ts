import { after } from "next/server";
import { live } from "@/lib/live/config";
import { calSignatureOk, parseBooking } from "@/lib/live/calcom";
import { entryByEmail, provision, setCall } from "@/lib/live/workspace";
import { notify } from "@/lib/live/notify";
import { markBooked } from "@/lib/pipeline/store";

// Cal.com: a booking for the first call. Matches the attendee to a pipeline
// entry, records the call time and link, marks it Call booked, and makes the
// workspace in the background.
export async function POST(request: Request) {
  if (!live.enabled() || !live.calcomSecret()) return new Response("Not found", { status: 404 });
  const body = await request.text();
  if (body.length > 100_000) return new Response("Too large", { status: 413 });
  if (!calSignatureOk(body, request.headers.get("x-cal-signature-256"), live.calcomSecret())) return new Response("Forbidden", { status: 403 });
  let booking;
  try {
    booking = parseBooking(JSON.parse(body));
  } catch {
    booking = null;
  }
  if (!booking) return new Response("Bad request", { status: 400 });
  if (!["BOOKING_CREATED", "BOOKING_RESCHEDULED"].includes(booking.trigger)) return Response.json({ ok: true, ignored: booking.trigger });

  let entryId: string | null = null;
  for (const email of booking.emails) {
    entryId = await entryByEmail(email);
    if (entryId) break;
  }
  if (!entryId) {
    after(() => notify({ title: "Booking with no matching enquiry", message: "A first call was booked by someone not in the pipeline at Teardown sent. Check Cal.com and set it up by hand.", priority: "default" }));
    return Response.json({ ok: true, matched: false });
  }
  await setCall(entryId, booking.startTime, booking.meetingUrl, booking.uid);
  await markBooked(entryId).catch(() => false);
  const id = entryId;
  after(() => provision(id).catch((error) => console.error("provision failed", String(error))));
  return Response.json({ ok: true, matched: true });
}
