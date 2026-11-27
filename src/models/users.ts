import { getSupabaseAdmin } from "@/lib/supabase";
import { ApiError } from "@/lib/http";

export interface UserAddress {
  street?: string;
  number?: string;
  apartment?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  notes?: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  address: UserAddress;
  created_at: string;
  updated_at: string;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const supabase = getSupabaseAdmin();
  const normalized = email.trim().toLowerCase();

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("email", normalized)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, `Database error finding user: ${error.message}`);
  }

  return (data as UserRecord | null) ?? null;
}

export async function findOrCreateUserByEmail(email: string): Promise<{
  user: UserRecord;
  created: boolean;
}> {
  const normalized = email.trim().toLowerCase();
  const existing = await findUserByEmail(normalized);
  if (existing) {
    return { user: existing, created: false };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("users")
    .insert({ email: normalized })
    .select("*")
    .single();

  if (error) {
    throw new ApiError(500, `Database error creating user: ${error.message}`);
  }

  return { user: data as UserRecord, created: true };
}

export async function findUserById(userId: string): Promise<UserRecord | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, `Database error loading user: ${error.message}`);
  }

  return (data as UserRecord | null) ?? null;
}

export async function updateUserProfile(
  userId: string,
  updates: {
    name?: string;
    phone?: string;
    address?: UserAddress;
  }
): Promise<UserRecord> {
  const supabase = getSupabaseAdmin();

  const payload: Record<string, unknown> = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.phone !== undefined) payload.phone = updates.phone;
  if (updates.address !== undefined) payload.address = updates.address;

  const { data, error } = await supabase
    .from("users")
    .update(payload)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    throw new ApiError(500, `Database error updating user: ${error.message}`);
  }

  return data as UserRecord;
}

export async function updateUserAddress(
  userId: string,
  address: UserAddress
): Promise<UserRecord> {
  const existing = await findUserById(userId);
  if (!existing) {
    throw new ApiError(404, "User not found");
  }

  const mergedAddress: UserAddress = {
    ...(existing.address || {}),
    ...address,
  };

  return updateUserProfile(userId, { address: mergedAddress });
}
