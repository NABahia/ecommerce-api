import { SignJWT, jwtVerify } from "jose";
import { ApiError } from "./http";

export interface AuthTokenPayload {
  userId: string;
  email: string;
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, "JWT_SECRET is not configured");
  }
  return new TextEncoder().encode(secret);
}

export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({ email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecretKey());
}

export async function verifyAuthToken(token: string): Promise<AuthTokenPayload> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (!payload.sub || typeof payload.email !== "string") {
      throw new ApiError(401, "Invalid token payload");
    }
    return {
      userId: payload.sub,
      email: payload.email,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, "Invalid or expired token");
  }
}

export async function requireAuth(request: Request): Promise<AuthTokenPayload> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    throw new ApiError(401, "Missing Authorization header");
  }

  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new ApiError(
      401,
      "Invalid Authorization format. Expected: Bearer <token>"
    );
  }

  return verifyAuthToken(token);
}
