import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase";
import { ApiError } from "@/lib/http";

export interface AuthCodeRecord {
  id: string;
  user_id: string;
  email: string;
  code: string;
  expires_at: string;
  used: boolean;
  created_at: string;
}

const CODE_TTL_MINUTES = 20;

export function generateVerificationCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function createAuthCode(params: {
  userId: string;
  email: string;
}): Promise<AuthCodeRecord> {
  const supabase = getSupabaseAdmin();
  const normalizedEmail = params.email.trim().toLowerCase();

  // Invalidate any previous unused codes for this user
  await supabase
    .from("auth_codes")
    .update({ used: true })
    .eq("user_id", params.userId)
    .eq("used", false);

  const code = generateVerificationCode();
  const expiresAt = new Date(
    Date.now() + CODE_TTL_MINUTES * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from("auth_codes")
    .insert({
      user_id: params.userId,
      email: normalizedEmail,
      code,
      expires_at: expiresAt,
      used: false,
    })
    .select("*")
    .single();

  if (error) {
    throw new ApiError(
      500,
      `Database error creating auth code: ${error.message}`
    );
  }

  return data as AuthCodeRecord;
}

export async function verifyAndConsumeAuthCode(params: {
  email: string;
  code: string;
}): Promise<AuthCodeRecord> {
  const supabase = getSupabaseAdmin();
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanCode = params.code.trim();

  const { data, error } = await supabase
    .from("auth_codes")
    .select("*")
    .eq("email", normalizedEmail)
    .eq("code", cleanCode)
    .eq("used", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new ApiError(
      500,
      `Database error verifying auth code: ${error.message}`
    );
  }

  const record = data as AuthCodeRecord | null;
  if (!record) {
    throw new ApiError(401, "Invalid email or verification code");
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await supabase
      .from("auth_codes")
      .update({ used: true })
      .eq("id", record.id);
    throw new ApiError(401, "Verification code has expired");
  }

  // Mark code as used so it cannot be reused
  const { error: updateError } = await supabase
    .from("auth_codes")
    .update({ used: true })
    .eq("id", record.id)
    .eq("used", false);

  if (updateError) {
    throw new ApiError(
      500,
      `Database error invalidating auth code: ${updateError.message}`
    );
  }

  return record;
}
