import { jsonResponse, optionsResponse } from "@/lib/http";

function isConfigured(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Ignore unmodified placeholder values copied from .env.example
  if (
    trimmed.includes("tu-") ||
    trimmed.includes("tu_") ||
    trimmed.includes("XXXXXXXX") ||
    trimmed.startsWith("cambia-esto")
  ) {
    return false;
  }
  return true;
}

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET() {
  const emailProvider = isConfigured(process.env.RESEND_API_KEY)
    ? "resend"
    : isConfigured(process.env.SENDGRID_API_KEY)
      ? "sendgrid"
      : "console-fallback";

  return jsonResponse({
    status: "ok",
    timestamp: new Date().toISOString(),
    integrations: {
      supabase:
        isConfigured(process.env.SUPABASE_URL) &&
        isConfigured(process.env.SUPABASE_SERVICE_ROLE_KEY),
      jwt: isConfigured(process.env.JWT_SECRET),
      airtable:
        isConfigured(process.env.AIRTABLE_API_KEY) &&
        isConfigured(process.env.AIRTABLE_BASE_ID),
      algolia:
        isConfigured(process.env.ALGOLIA_APP_ID) &&
        isConfigured(process.env.ALGOLIA_API_KEY),
      email: emailProvider,
      mercadopago: isConfigured(process.env.MP_ACCESS_TOKEN),
    },
  });
}
