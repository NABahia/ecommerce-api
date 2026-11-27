import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-sync-secret",
};

export function jsonResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: CORS_HEADERS,
  });
}

export function optionsResponse(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function parseJsonBody<T = unknown>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError(400, "Invalid or missing JSON body");
  }
}

export function handleError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return jsonResponse(
      {
        error: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
      error.status
    );
  }

  if (error instanceof ZodError) {
    return jsonResponse(
      {
        error: "Validation error",
        details: error.flatten().fieldErrors,
      },
      400
    );
  }

  console.error("[API Error]", error);
  const message =
    error instanceof Error ? error.message : "Internal server error";

  return jsonResponse({ error: message }, 500);
}
