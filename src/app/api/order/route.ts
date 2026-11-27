import {
  ApiError,
  handleError,
  jsonResponse,
  optionsResponse,
} from "@/lib/http";
import { requireAuth } from "@/lib/jwt";
import { createOrderController } from "@/controllers/orders";

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  try {
    const { userId } = await requireAuth(request);
    const url = new URL(request.url);
    const productId = url.searchParams.get("productId");

    let rawBody: unknown = undefined;
    const text = await request.text();
    if (text.trim()) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        throw new ApiError(400, "Invalid JSON body");
      }
    }

    const result = await createOrderController({
      userId,
      productId,
      rawBody,
    });

    return jsonResponse(result, 201);
  } catch (error) {
    return handleError(error);
  }
}
