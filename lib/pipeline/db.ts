import postgres from "postgres";
import type { Triage } from "./triage";
import { STAGES, stage, type StageKey } from "./stages";
import { addDays, addWorkingDays, isoDate, nextMonday } from "../workdays";

// The pipeline lives in one Postgres database (DATABASE_URL, e.g. Neon from the Vercel Marketplace).
// Tables are created on first use, so there is no separate migration step.

export type Opportunity = {
  id: string;
  created_at: Date;
  updated_at: Date;
  name: string;
  email: string;
  website: string;
  sell: string;
  task: string;
  source: string;
  updates: boolean;
  stage: StageKey;
  next_action: string;
  due_on: string | null;
  teardown_week: string | null;
  video_url: string | null;
  closed_reason: string | null;
  triage: Triage | null;
  triage_error: string | null;
};

export type OpportunityEvent = { id: number; at: Date; kind: string; detail: string };

export const TEARDOWNS_PER_WEEK = 3;

let client: postgres.Sql | null = null;
let ready: Promise<unknown> | null = null;

export function pipelineEnabled() {
  return Boolean(process.env.DATABASE_URL);
}

async function sql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  client ??= postgres(process.env.DATABASE_URL, {
    max: 1,
    onnotice: () => {},
    // Dates come back as "YYYY-MM-DD" strings, which is all the pipeline needs.
    types: { date: { to: 1082, from: [1082], serialize: (v: string) => v, parse: (v: string) => v } },
  });
  ready ??= client.unsafe(`
    create table if not exists opportunities (
      id uuid primary key default gen_random_uuid(),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      name text not null,
      email text not null,
      website text not null,
      sell text not null,
      task text not null,
      source text not null,
      updates boolean not null default false,
      stage text not null default 'new',
      next_action text not null default '',
      due_on date,
      teardown_week date,
      video_url text,
      closed_reason text,
      triage jsonb,
      triage_error text
    );
    create table if not exists opportunity_events (
      id bigserial primary key,
      opportunity_id uuid not null references opportunities(id) on delete cascade,
      at timestamptz not null default now(),
      kind text not null,
      detail text not null default ''
    );
    create index if not exists opportunity_events_by_opp on opportunity_events (opportunity_id, at);
  `);
  await ready;
  return client;
}

export function defaultDue(key: StageKey) {
  const days = stage(key).days;
  return days ? isoDate(addWorkingDays(days)) : null;
}

export async function createOpportunity(input: {
  name: string; email: string; website: string; sell: string; task: string; source: string; updates: boolean;
}) {
  const db = await sql();
  const [row] = await db<Opportunity[]>`
    insert into opportunities ${db({ ...input, stage: "new", next_action: stage("new").next, due_on: defaultDue("awaiting_review") })}
    returning *`;
  await logEvent(row.id, "created", "Enquiry came in through the teardown form");
  return row;
}

export async function getOpportunity(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await sql();
  const [row] = await db<Opportunity[]>`select * from opportunities where id = ${id}`;
  return row ?? null;
}

export async function listOpportunities() {
  const db = await sql();
  return db<Opportunity[]>`
    select * from opportunities
    order by (stage = 'closed'), due_on nulls last, created_at desc`;
}

export async function listEvents(id: string) {
  const db = await sql();
  return db<OpportunityEvent[]>`
    select id, at, kind, detail from opportunity_events where opportunity_id = ${id} order by at desc, id desc`;
}

export async function logEvent(id: string, kind: string, detail = "") {
  const db = await sql();
  await db`insert into opportunity_events (opportunity_id, kind, detail) values (${id}, ${kind}, ${detail})`;
}

type Changes = Partial<Pick<Opportunity,
  "stage" | "next_action" | "due_on" | "teardown_week" | "video_url" | "closed_reason" | "triage" | "triage_error">>;

export async function updateOpportunity(id: string, changes: Changes) {
  const db = await sql();
  const values: Record<string, unknown> = { ...changes, updated_at: new Date() };
  if (changes.triage !== undefined) values.triage = changes.triage === null ? null : db.json(changes.triage);
  const [row] = await db<Opportunity[]>`
    update opportunities set ${db(values)} where id = ${id} returning *`;
  return row;
}

/** Moves an entry to a stage with that stage's default next action and due date, unless given. */
export async function moveTo(id: string, key: StageKey, extra: Changes = {}) {
  return updateOpportunity(id, {
    stage: key,
    next_action: stage(key).next,
    due_on: defaultDue(key),
    ...(key === "closed" ? {} : { closed_reason: null }),
    ...extra,
  });
}

/** The first week, starting next Monday, with fewer than three teardowns booked. */
export async function nextFreeTeardownWeek() {
  const db = await sql();
  const taken = await db<{ week: string; n: number }[]>`
    select teardown_week as week, count(*)::int as n from opportunities
    where teardown_week is not null group by teardown_week`;
  const counts = new Map(taken.map((t) => [t.week, t.n]));
  let week = nextMonday();
  while ((counts.get(isoDate(week)) ?? 0) >= TEARDOWNS_PER_WEEK) week = addDays(week, 7);
  return isoDate(week);
}

export { STAGES };
