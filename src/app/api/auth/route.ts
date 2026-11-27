import {
  handleError,
  jsonResponse,
  optionsResponse,
  parseJsonBody,
} from "@/lib/http";
import { sendAuthCodeController } from "@/controllers/auth";

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await sendAuthCodeController(body);
    return jsonResponse(result, 200);
  } catch (error) {
    return handleError(error);
  }
}
