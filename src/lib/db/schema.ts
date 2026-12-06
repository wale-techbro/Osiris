import type { IntelligenceReport } from "@/lib/agents/schemas";
import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const intelligenceReports = pgTable("intelligence_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  status: text("status").notNull().default("completed"),
  report: jsonb("report").$type<IntelligenceReport>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
