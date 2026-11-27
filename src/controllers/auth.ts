import { z } from "zod";
import { findOrCreateUserByEmail, findUserById } from "@/models/users";
import { createAuthCode, verifyAndConsumeAuthCode } from "@/models/auth";
import { sendAuthCodeEmail } from "@/lib/email";
import { signAuthToken } from "@/lib/jwt";
import { ApiError } from "@/lib/http";

const sendCodeSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
});

const exchangeTokenSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
  code: z
    .union([z.string(), z.number()])
    .transform((val) => String(val).trim())
    .refine((val) => val.length >= 4, "Verification code is required"),
});

export async function sendAuthCodeController(rawBody: unknown) {
  const { email } = sendCodeSchema.parse(rawBody);
  const { user, created } = await findOrCreateUserByEmail(email);
  const authCode = await createAuthCode({
    userId: user.id,
    email: user.email,
  });

  const emailResult = await sendAuthCodeEmail(user.email, authCode.code);

  return {
    message: "Verification code sent to email",
    email: user.email,
    userCreated: created,
    expiresAt: authCode.expires_at,
    emailProvider: emailResult.provider,
  };
}

export async function verifyAuthCodeController(rawBody: unknown) {
  const { email, code } = exchangeTokenSchema.parse(rawBody);
  const consumed = await verifyAndConsumeAuthCode({ email, code });

  const user = await findUserById(consumed.user_id);
  if (!user) {
    throw new ApiError(404, "User associated with this code was not found");
  }

  const token = await signAuthToken({
    userId: user.id,
    email: user.email,
  });

  return {
    token,
    user,
  };
}
