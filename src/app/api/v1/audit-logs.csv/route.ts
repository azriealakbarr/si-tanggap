import { auditCsv } from "@/lib/server/csv";
import { getRepository } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

export function GET(): Response {
  return new Response(auditCsv(getRepository().read()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8; header=present",
      "Content-Disposition": 'attachment; filename="sitanggap-audit-log.csv"',
      "Cache-Control": "no-store",
    },
  });
}
