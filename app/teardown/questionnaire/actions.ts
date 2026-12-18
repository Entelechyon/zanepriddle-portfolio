"use server";

import { redirect } from "next/navigation";
import { parseQuestionnaire } from "@/lib/pipeline/input";
import { readToken } from "@/lib/pipeline/security";
import { queue } from "@/lib/pipeline/store";

export async function submitQuestionnaire(form: FormData) {
  const token = form.get("token");
  const id = readToken(token, "questionnaire");
  const path = "/teardown/questionnaire";
  if (!id) redirect(path);
  const answers = parseQuestionnaire(form);
  const back = `${path}?token=${encodeURIComponent(String(token))}`;
  if (!answers) redirect(back + "&issue=invalid");
  let saved: boolean;
  try { saved = await queue(id, answers); } catch { redirect(back + "&issue=unavailable"); }
  redirect(back + (saved ? "" : "&issue=closed"));
}
