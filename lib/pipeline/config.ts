export const pipeline = {
  timeZone: "Australia/Melbourne",
  weeklyCap: 3,
  decisionDays: 7,
  questionnaireDays: 30,
  fit: {
    for: [
      "Has a repetitive job that eats hours every week and wants it handled",
      "Wants a working system, not a plan, and will work alongside the builder",
      "Values less manual work, results and candid feedback over extra tools",
    ],
    against: [
      "Mainly wants advice or a strategy deck rather than something built",
      "Prioritises the lowest price above the outcome",
      "Needs a large platform rebuild instead of a small, bounded first workflow",
    ],
  },
} as const;
