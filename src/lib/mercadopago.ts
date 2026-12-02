import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { ApiError } from "./http";

function getMercadoPagoClient(): MercadoPagoConfig {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    throw new ApiError(
      500,
      "MercadoPago is not configured. Set MP_ACCESS_TOKEN (from your MercadoPago seller test user)."
    );
  }

  return new MercadoPagoConfig({
    accessToken,
  });
}

export interface CreatePreferenceInput {
  orderId: string;
  productId: string;
  title: string;
  description?: string;
  price: number;
  currency?: string;
  buyerEmail: string;
  pictureUrl?: string;
}

export interface CreatePreferenceResult {
  preferenceId: string;
  initPoint: string;
  sandboxInitPoint: string;
}

export async function createMercadoPagoPreference(
  input: CreatePreferenceInput
): Promise<CreatePreferenceResult> {
  const client = getMercadoPagoClient();
  const preference = new Preference(client);

  const apiBaseUrl = (
    process.env.API_BASE_URL || "http://localhost:3001"
  ).replace(/\/$/, "");
  const frontendBaseUrl = (
    process.env.FRONTEND_BASE_URL || "http://localhost:3000"
  ).replace(/\/$/, "");
  const currencyId = input.currency || process.env.MP_CURRENCY_ID || "ARS";

  const isPublicHttps = apiBaseUrl.startsWith("https://");

  const isTestToken = (process.env.MP_ACCESS_TOKEN || "").startsWith("TEST-");
  const shouldAttachPayer =
    !isTestToken || input.buyerEmail.endsWith("@testuser.com");

  const result = await preference.create({
    body: {
      items: [
        {
          id: input.productId,
          title: input.title,
          description: input.description?.slice(0, 250) || input.title,
          quantity: 1,
          currency_id: currencyId,
          unit_price: Number(input.price),
          ...(input.pictureUrl ? { picture_url: input.pictureUrl } : {}),
        },
      ],
      ...(shouldAttachPayer ? { payer: { email: input.buyerEmail } } : {}),
      external_reference: input.orderId,
      back_urls: {
        success: `${frontendBaseUrl}/checkout/success?orderId=${input.orderId}`,
        failure: `${frontendBaseUrl}/checkout/failure?orderId=${input.orderId}`,
        pending: `${frontendBaseUrl}/checkout/pending?orderId=${input.orderId}`,
      },
      ...(isPublicHttps
        ? {
            auto_return: "approved",
            notification_url: `${apiBaseUrl}/api/ipn/mercadopago`,
          }
        : {}),
    },
  });

  if (!result.id || !result.init_point) {
    throw new ApiError(502, "Failed to create MercadoPago preference", result);
  }

  return {
    preferenceId: result.id,
    initPoint: result.init_point,
    sandboxInitPoint: result.sandbox_init_point || result.init_point,
  };
}

export interface VerifiedMercadoPagoPayment {
  id: string;
  status: string;
  statusDetail?: string;
  externalReference?: string;
  transactionAmount?: number;
  currencyId?: string;
}

export async function getMercadoPagoPaymentById(
  paymentId: string
): Promise<VerifiedMercadoPagoPayment> {
  const client = getMercadoPagoClient();
  const payment = new Payment(client);

  const result = await payment.get({ id: paymentId });

  return {
    id: String(result.id ?? paymentId),
    status: String(result.status ?? "unknown"),
    statusDetail: result.status_detail,
    externalReference: result.external_reference,
    transactionAmount: result.transaction_amount,
    currencyId: result.currency_id,
  };
}
