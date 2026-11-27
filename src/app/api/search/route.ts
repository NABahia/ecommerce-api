import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { searchProductsController } from "@/controllers/products";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const result = await searchProductsController(url);
    return jsonResponse(result, 200);
  } catch (error) {
    return handleError(error);
  }
}
