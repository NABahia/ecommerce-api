import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { getProductByIdController } from "@/controllers/products";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const product = await getProductByIdController(id);
    return jsonResponse(product, 200);
  } catch (error) {
    return handleError(error);
  }
}
