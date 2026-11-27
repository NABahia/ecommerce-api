interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  provider: "resend" | "sendgrid" | "console";
  delivered: boolean;
}

export async function sendEmail(input: SendEmailInput): Promise<EmailSendResult> {
  const from = process.env.EMAIL_FROM || "onboarding@resend.dev";
  const resendKey = process.env.RESEND_API_KEY;
  const sendgridKey = process.env.SENDGRID_API_KEY;

  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!res.ok) {
      const errorBody = await res.text();
      throw new Error(`Resend error (${res.status}): ${errorBody}`);
    }

    return { provider: "resend", delivered: true };
  }

  if (sendgridKey) {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sendgridKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: input.to }] }],
        from: { email: from },
        subject: input.subject,
        content: [
          { type: "text/plain", value: input.text },
          { type: "text/html", value: input.html },
        ],
      }),
    });

    if (!res.ok) {
      const errorBody = await res.text();
      throw new Error(`SendGrid error (${res.status}): ${errorBody}`);
    }

    return { provider: "sendgrid", delivered: true };
  }

  // Fallback for local testing when no email provider is configured yet
  console.log("========================================");
  console.log("[Email Fallback — Console]");
  console.log(`To: ${input.to}`);
  console.log(`Subject: ${input.subject}`);
  console.log(input.text);
  console.log("========================================");

  return { provider: "console", delivered: false };
}

export async function sendAuthCodeEmail(email: string, code: string) {
  return sendEmail({
    to: email,
    subject: `Tu código de acceso: ${code}`,
    text: `Tu código de verificación es ${code}. Vence en 20 minutos.`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>Código de verificación</h2>
        <p>Usá este código para iniciar sesión:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px; margin: 24px 0;">
          ${code}
        </p>
        <p style="color: #666;">Este código vence en 20 minutos y solo puede usarse una vez.</p>
      </div>
    `,
  });
}

export async function sendOrderPaidUserEmail(params: {
  to: string;
  orderId: string;
  productTitle: string;
  price: number;
  currency: string;
}) {
  return sendEmail({
    to: params.to,
    subject: `¡Pago confirmado! Orden #${params.orderId.slice(0, 8)}`,
    text: `Recibimos tu pago por ${params.productTitle} (${params.currency} ${params.price}). ID de orden: ${params.orderId}.`,
    html: `
      <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
        <h2>¡Gracias por tu compra!</h2>
        <p>Tu pago fue confirmado correctamente.</p>
        <ul>
          <li><strong>Orden:</strong> ${params.orderId}</li>
          <li><strong>Producto:</strong> ${params.productTitle}</li>
          <li><strong>Total:</strong> ${params.currency} ${params.price}</li>
        </ul>
        <p>Te avisaremos cuando tu pedido esté en camino.</p>
      </div>
    `,
  });
}

export async function sendInternalOrderNotificationEmail(params: {
  orderId: string;
  buyerEmail: string;
  productId: string;
  productTitle: string;
  price: number;
  currency: string;
  paymentId: string;
  additionalInfo?: Record<string, unknown>;
}) {
  const internalEmail = process.env.INTERNAL_NOTIFICATION_EMAIL;
  if (!internalEmail) {
    return null;
  }

  return sendEmail({
    to: internalEmail,
    subject: `[Nueva venta paga] Orden #${params.orderId.slice(0, 8)} - ${params.productTitle}`,
    text: [
      `Nueva orden pagada para procesar:`,
      `Order ID: ${params.orderId}`,
      `Payment ID: ${params.paymentId}`,
      `Comprador: ${params.buyerEmail}`,
      `Producto: ${params.productTitle} (${params.productId})`,
      `Monto: ${params.currency} ${params.price}`,
      `Info adicional: ${JSON.stringify(params.additionalInfo ?? {})}`,
    ].join("\n"),
    html: `
      <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto;">
        <h2>Nueva compra confirmada para despachar</h2>
        <ul>
          <li><strong>Order ID:</strong> ${params.orderId}</li>
          <li><strong>MercadoPago Payment ID:</strong> ${params.paymentId}</li>
          <li><strong>Comprador:</strong> ${params.buyerEmail}</li>
          <li><strong>Producto:</strong> ${params.productTitle} (${params.productId})</li>
          <li><strong>Monto:</strong> ${params.currency} ${params.price}</li>
        </ul>
        <pre style="background: #f4f4f4; padding: 12px; border-radius: 6px;">${JSON.stringify(
          params.additionalInfo ?? {},
          null,
          2
        )}</pre>
      </div>
    `,
  });
}
