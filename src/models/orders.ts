import { getSupabaseAdmin } from "@/lib/supabase";
import { ApiError } from "@/lib/http";

export type OrderStatus = "pending" | "paid" | "rejected" | "cancelled";

export interface ProductSnapshot {
  id: string;
  title: string;
  price: number;
  currency: string;
  image?: string;
}

export interface OrderRecord {
  id: string;
  user_id: string;
  product_id: string;
  product_snapshot: ProductSnapshot;
  additional_info: Record<string, unknown>;
  status: OrderStatus;
  external_payment_id: string | null;
  mp_preference_id: string | null;
  mp_init_point: string | null;
  created_at: string;
  updated_at: string;
}

export async function createOrderModel(params: {
  userId: string;
  productId: string;
  productSnapshot: ProductSnapshot;
  additionalInfo?: Record<string, unknown>;
}): Promise<OrderRecord> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("orders")
    .insert({
      user_id: params.userId,
      product_id: params.productId,
      product_snapshot: params.productSnapshot,
      additional_info: params.additionalInfo ?? {},
      status: "pending",
    })
    .select("*")
    .single();

  if (error) {
    throw new ApiError(500, `Database error creating order: ${error.message}`);
  }

  return data as OrderRecord;
}

export async function attachMercadoPagoToOrderModel(params: {
  orderId: string;
  preferenceId: string;
  initPoint: string;
}): Promise<OrderRecord> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("orders")
    .update({
      mp_preference_id: params.preferenceId,
      mp_init_point: params.initPoint,
    })
    .eq("id", params.orderId)
    .select("*")
    .single();

  if (error) {
    throw new ApiError(
      500,
      `Database error saving MercadoPago data: ${error.message}`
    );
  }

  return data as OrderRecord;
}

export async function findOrderByIdModel(
  orderId: string
): Promise<OrderRecord | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error) {
    // Postgres invalid UUID syntax -> return null (404)
    if (error.code === "22P02") {
      return null;
    }
    throw new ApiError(500, `Database error loading order: ${error.message}`);
  }

  return (data as OrderRecord | null) ?? null;
}

export async function listOrdersByUserIdModel(
  userId: string
): Promise<OrderRecord[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new ApiError(500, `Database error listing orders: ${error.message}`);
  }

  return (data as OrderRecord[]) ?? [];
}

export async function updateOrderStatusModel(params: {
  orderId: string;
  status: OrderStatus;
  externalPaymentId?: string;
}): Promise<OrderRecord> {
  const supabase = getSupabaseAdmin();

  const updatePayload: Record<string, unknown> = {
    status: params.status,
  };
  if (params.externalPaymentId) {
    updatePayload.external_payment_id = params.externalPaymentId;
  }

  const { data, error } = await supabase
    .from("orders")
    .update(updatePayload)
    .eq("id", params.orderId)
    .select("*")
    .single();

  if (error) {
    throw new ApiError(
      500,
      `Database error updating order status: ${error.message}`
    );
  }

  return data as OrderRecord;
}
