import { z } from "zod";
import {
  findUserById,
  updateUserAddress,
  updateUserProfile,
} from "@/models/users";
import { ApiError } from "@/lib/http";

const addressSchema = z
  .object({
    street: z.string().trim().min(1).optional(),
    number: z.string().trim().min(1).optional(),
    apartment: z.string().trim().optional(),
    city: z.string().trim().min(1).optional(),
    state: z.string().trim().min(1).optional(),
    zipCode: z.string().trim().min(1).optional(),
    country: z.string().trim().min(1).optional(),
    notes: z.string().trim().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one address field must be provided",
  });

const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().min(3).max(40).optional(),
    address: addressSchema.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field (name, phone, address) must be provided",
  });

export async function getMeController(userId: string) {
  const user = await findUserById(userId);
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  return user;
}

export async function patchMeController(userId: string, rawBody: unknown) {
  const updates = updateMeSchema.parse(rawBody);
  return updateUserProfile(userId, updates);
}

export async function patchMeAddressController(
  userId: string,
  rawBody: unknown
) {
  // Accept either direct address object `{ street, city, ... }` or `{ address: { ... } }`
  const candidate =
    rawBody &&
    typeof rawBody === "object" &&
    "address" in rawBody &&
    typeof (rawBody as { address: unknown }).address === "object"
      ? (rawBody as { address: unknown }).address
      : rawBody;

  const address = addressSchema.parse(candidate);
  return updateUserAddress(userId, address);
}
