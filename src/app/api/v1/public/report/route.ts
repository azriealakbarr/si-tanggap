import { CitizenReportInputSchema } from "@/lib/engine/types";
import { applySubmitReport } from "@/lib/ledger";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";

export const dynamic = "force-dynamic";

const BodySchema = CitizenReportInputSchema.strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, "report.submit");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const repo = getRepository();
  const report = repo.mutate((state) => applySubmitReport(state, auth.role, body.data));

  const result = toJson({ revision: repo.read().revision, report });
  publish("report.submitted", result);
  return ok(result, { status: 201 });
}
