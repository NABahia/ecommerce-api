import { z } from "zod";
import { ApiError } from "@/lib/http";
import { createMercadoPagoPreference } from "@/lib/mercadopago";
import { getProductByIdModel } from "@/models/products";
import { findUserById } from "@/models/users";
import {
  attachMercadoPagoToOrderModel,
  createOrderModel,
  findOrderByIdModel,
  listOrdersByUserIdModel,
} from "@/models/orders";

const optionalOrderBodySchema = z
  .object({
    additional_info: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough()
  .optional();

export async function createOrderController(params: {
  userId: string;
  productId: string | null;
  rawBody?: unknown;
}) {
  const productId = params.productId?.trim();
  if (!productId) {
    throw new ApiError(
      400,
      "Missing required query parameter: productId (example: POST /api/order?productId=recXXX)"
    );
  }

  const user = await findUserById(params.userId);
  if (!user) {
    throw new ApiError(404, "Authenticated user not found");
  }

  const product = await getProductByIdModel(productId);
  if (!product.inStock || product.stock <= 0) {
    throw new ApiError(409, `Product '${product.title}' is out of stock`);
  }
  if (product.price <= 0) {
    throw new ApiError(
      400,
      `Product '${product.title}' has an invalid price (${product.price})`
    );
  }

  const parsedBody = optionalOrderBodySchema.parse(params.rawBody);
  const additionalInfo: Record<string, unknown> = {
    ...(user.address && Object.keys(user.address).length > 0
      ? { shippingAddress: user.address }
      : {}),
    ...(parsedBody?.additional_info ?? parsedBody ?? {}),
  };

  const order = await createOrderModel({
    userId: user.id,
    productId: product.id,
    productSnapshot: {
      id: product.id,
      title: product.title,
      price: product.price,
      currency: product.currency,
      ...(product.images[0] ? { image: product.images[0] } : {}),
    },
    additionalInfo,
  });

  const preference = await createMercadoPagoPreference({
    orderId: order.id,
    productId: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    currency: product.currency,
    buyerEmail: user.email,
    pictureUrl: product.images[0],
  });

  const updatedOrder = await attachMercadoPagoToOrderModel({
    orderId: order.id,
    preferenceId: preference.preferenceId,
    initPoint: preference.initPoint,
  });

  return {
    orderId: updatedOrder.id,
    url: preference.initPoint,
    sandboxUrl: preference.sandboxInitPoint,
    status: updatedOrder.status,
    order: updatedOrder,
  };
}

export async function getMyOrdersController(userId: string) {
  const orders = await listOrdersByUserIdModel(userId);
  return {
    orders,
    total: orders.length,
  };
}

export async function getOrderByIdController(params: {
  userId: string;
  orderId: string;
}) {
  const order = await findOrderByIdModel(params.orderId);
  if (!order) {
    throw new ApiError(404, "Order not found");
  }

  if (order.user_id !== params.userId) {
    throw new ApiError(403, "You do not have permission to view this order");
  }

  return order;
}
