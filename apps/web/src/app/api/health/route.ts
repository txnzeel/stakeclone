import { connection } from "next/server";
import type { HealthReport } from "@stakeclone/shared";

/** Liveness of the web app itself. Runs at request time (see connection()). */
export async function GET() {
  await connection();
  const report: HealthReport = {
    service: "web",
    status: "ok",
    timestamp: new Date().toISOString(),
    checks: {},
  };
  return Response.json(report);
}
