// The client's one job. On the first call the build agent replaces this file
// with the client's job, built from src/components wherever it can.
//
// Until then it points at the fictional plumbing example, so the demo screen
// and the verifier have something real to run.

export { job } from "../examples/trades/job.ts";
