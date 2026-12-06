import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { readEnvironment } from "@/lib/env";
import * as schema from "./schema";

let client: ReturnType<typeof postgres> | undefined;

export function getDatabase() {
  const { DATABASE_URL } = readEnvironment();
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
  client ??= postgres(DATABASE_URL, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(client, { schema });
}

export async function closeDatabaseConnection() {
  if (client) {
    await client.end({ timeout: 5 });
    client = undefined;
  }
}
