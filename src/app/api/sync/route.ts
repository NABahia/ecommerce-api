import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { syncProductsController } from "@/controllers/products";

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  try {
    const result = await syncProductsController(request);
    return jsonResponse(result, 200);
  } catch (error) {
    return handleError(error);
  }
}
