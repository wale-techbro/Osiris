import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  InvestigationError,
  runInvestigation,
} from "@/lib/agents/investigation";
import { investigationRequestSchema } from "@/lib/agents/schemas";

export const maxDuration = 10;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = investigationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid investigation request.", details: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await runInvestigation(parsed.data));
  } catch (error) {
    if (error instanceof InvestigationError) {
      return NextResponse.json(
        { error: error.message, trace: error.trace },
        { status: 503 },
      );
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "An agent returned output that failed schema validation." },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: "The investigation could not be completed. Try again shortly." },
      { status: 503 },
    );
  }
}
