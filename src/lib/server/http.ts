import type { z } from "zod";

const MAX_BODY_BYTES = 16 * 1024;

type ErrorCode =
  | "FORBIDDEN_ROLE"
  | "INVALID_JSON"
  | "PAYLOAD_TOO_LARGE"
  | "VALIDATION_ERROR"
  | "NO_PENDING_POLICY"
  | "NO_PENDING_DIVERSION";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function ok<T>(data: T, init: { status?: number; headers?: HeadersInit } = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", NO_STORE["Cache-Control"]);
  return Response.json({ success: true, data }, { status: init.status ?? 200, headers });
}

export function fail(status: number, code: ErrorCode, message: string): Response {
  return Response.json(
    { success: false, error: { code, message } },
    { status, headers: NO_STORE },
  );
}

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: Response };

/**
 * Reads a JSON request body (empty body is treated as `{}`) and validates it with Zod.
 * Rejects bodies larger than 16 KiB before parsing.
 */
export async function readBody<S extends z.ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<ParseResult<z.output<S>>> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) {
    return { ok: false, response: fail(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 16 KiB") };
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return { ok: false, response: fail(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 16 KiB") };
  }

  let raw: unknown = {};
  if (text.trim().length > 0) {
    try {
      raw = JSON.parse(text);
    } catch {
      return { ok: false, response: fail(400, "INVALID_JSON", "Request body is not valid JSON") };
    }
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
      .join("; ");
    return { ok: false, response: fail(400, "VALIDATION_ERROR", message) };
  }
  return { ok: true, data: parsed.data };
}
