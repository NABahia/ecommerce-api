import { createAirtableOrderNotification } from "@/lib/airtable";
import {
  sendInternalOrderNotificationEmail,
  sendOrderPaidUserEmail,
} from "@/lib/email";
import { getMercadoPagoPaymentById } from "@/lib/mercadopago";
import {
  findOrderByIdModel,
  updateOrderStatusModel,
  type OrderStatus,
} from "@/models/orders";
import { findUserById } from "@/models/users";

function mapMercadoPagoStatus(mpStatus: string): OrderStatus {
  switch (mpStatus) {
    case "approved":
      return "paid";
    case "rejected":
      return "rejected";
    case "cancelled":
    case "refunded":
    case "charged_back":
      return "cancelled";
    default:
      return "pending";
  }
}

function extractPaymentNotification(
  url: URL,
  body: Record<string, unknown> | null
): { topic: string | null; paymentId: string | null } {
  const queryTopic =
    url.searchParams.get("topic") || url.searchParams.get("type");
  const queryId =
    url.searchParams.get("data.id") || url.searchParams.get("id");

  const bodyType =
    typeof body?.type === "string"
      ? body.type
      : typeof body?.topic === "string"
        ? body.topic
        : null;

  const bodyData =
    body?.data && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : null;

  const bodyId =
    bodyData?.id !== undefined
      ? String(bodyData.id)
      : body?.id !== undefined
        ? String(body.id)
        : null;

  const topic = bodyType || queryTopic;
  const paymentId = bodyId || queryId;

  return { topic, paymentId };
}

export async function handleMercadoPagoIpnController(
  request: Request
): Promise<Record<string, unknown>> {
  const url = new URL(request.url);

  let body: Record<string, unknown> | null = null;
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text) as Record<string, unknown>;
    }
  } catch {
    body = null;
  }

  const { topic, paymentId } = extractPaymentNotification(url, body);

  if (!paymentId) {
    return {
      received: true,
      ignored: true,
      reason: "No payment ID found in notification",
    };
  }

  // Only process payment notifications (ignore merchant_order or other events)
  if (topic && !topic.toLowerCase().includes("payment")) {
    return {
      received: true,
      ignored: true,
      reason: `Topic '${topic}' ignored`,
    };
  }

  const payment = await getMercadoPagoPaymentById(paymentId);
  const orderId = payment.externalReference;

  if (!orderId) {
    return {
      received: true,
      ignored: true,
      reason: "Payment has no external_reference matching an order",
      paymentId: payment.id,
    };
  }

  const existingOrder = await findOrderByIdModel(orderId);
  if (!existingOrder) {
    return {
      received: true,
      ignored: true,
      reason: `Order '${orderId}' not found`,
      paymentId: payment.id,
    };
  }

  const newStatus = mapMercadoPagoStatus(payment.status);
  const wasAlreadyPaid = existingOrder.status === "paid";

  const updatedOrder = await updateOrderStatusModel({
    orderId: existingOrder.id,
    status: newStatus,
    externalPaymentId: payment.id,
  });

  const notifications = {
    buyerEmailSent: false,
    internalEmailSent: false,
    airtableLogged: false,
  };

  if (newStatus === "paid" && !wasAlreadyPaid) {
    const buyer = await findUserById(existingOrder.user_id);
    const buyerEmail = buyer?.email;
    const snapshot = existingOrder.product_snapshot;

    if (buyerEmail) {
      try {
        await sendOrderPaidUserEmail({
          to: buyerEmail,
          orderId: updatedOrder.id,
          productTitle: snapshot.title,
          price: snapshot.price,
          currency: snapshot.currency,
        });
        notifications.buyerEmailSent = true;
      } catch (err) {
        console.error("[IPN] Failed sending buyer confirmation email:", err);
      }
    }

    try {
      const internalEmailResult = await sendInternalOrderNotificationEmail({
        orderId: updatedOrder.id,
        buyerEmail: buyerEmail || "unknown",
        productId: existingOrder.product_id,
        productTitle: snapshot.title,
        price: snapshot.price,
        currency: snapshot.currency,
        paymentId: payment.id,
        additionalInfo: existingOrder.additional_info,
      });
      notifications.internalEmailSent = Boolean(internalEmailResult);
    } catch (err) {
      console.error("[IPN] Failed sending internal notification email:", err);
    }

    notifications.airtableLogged = await createAirtableOrderNotification({
      orderId: updatedOrder.id,
      paymentId: payment.id,
      buyerEmail: buyerEmail || "unknown",
      productId: existingOrder.product_id,
      productTitle: snapshot.title,
      price: snapshot.price,
      currency: snapshot.currency,
      status: updatedOrder.status,
    });
  }

  return {
    received: true,
    orderId: updatedOrder.id,
    paymentId: payment.id,
    mercadopagoStatus: payment.status,
    orderStatus: updatedOrder.status,
    notifications,
  };
}
