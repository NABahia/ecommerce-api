import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { requireAuth } from "@/lib/jwt";
import { getMyOrdersController } from "@/controllers/orders";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: Request) {
  try {
    const { userId } = await requireAuth(request);
    const result = await getMyOrdersController(userId);
    return jsonResponse(result, 200);
  } catch (error) {
    return handleError(error);
  }
}
