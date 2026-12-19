// The component library. Build each client's job from these before writing
// anything new; when a client needs something these don't cover, write it
// here (generic, no client details) so the next client gets it too.
//
//   classify     sort a message by rules, and say which words decided it
//   exceptions   spot "stop", "already decided", complaints and legal mentions
//   followup     business-day follow-up dates that stop when they should
//   approval     queue anything that needs a person, approve or reject it

export { because, classify, type Classification, type Rule } from "./classify.ts";
export { commonExceptions, findExceptions, has, type Exception, type ExceptionRule } from "./exceptions.ts";
export { addBusinessDays, isBusinessDay, isDue, nextFollowUp, type FollowUpPlan, type FollowUpState, type NextFollowUp } from "./followup.ts";
export { resolveItem, toQueue, waiting, type ApprovalItem, type ApprovalStatus } from "./approval.ts";
