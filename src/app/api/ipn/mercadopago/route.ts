import { handleError, jsonResponse, optionsResponse } from "@/lib/http";
import { handleMercadoPagoIpnController } from "@/controllers/ipn";

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  try {
    const result = await handleMercadoPagoIpnController(request);
    return jsonResponse(result, 200);
  } catch (error) {
    return handleError(error);
  }
}
