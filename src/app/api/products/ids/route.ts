import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { listAllProductIdsController } from "@/controllers/products";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET() {
  try {
    const result = await listAllProductIdsController();
    return jsonResponse(result, 200);
  } catch (error) {
    return handleError(error);
  }
}
