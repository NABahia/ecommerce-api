import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { requireAuth } from "@/lib/jwt";
import { getOrderByIdController } from "@/controllers/orders";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(
  request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { userId } = await requireAuth(request);
    const { orderId } = await context.params;
    const order = await getOrderByIdController({ userId, orderId });
    return jsonResponse(order, 200);
  } catch (error) {
    return handleError(error);
  }
}
