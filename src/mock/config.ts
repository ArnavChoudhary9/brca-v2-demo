import type { Config } from "@/types";

export const config: Config = {
  billTiers: { tier1Max: 5000, tier2Max: 25000 },
  reallocationDays: 7,
  shareTable: { first: 100, second: 70, third: 50, fourth: 30, participation: 10 },
  escalation: { remindHours: 48, escalateHours: 96 },
};
