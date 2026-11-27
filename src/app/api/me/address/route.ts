import {
  handleError,
  jsonResponse,
  optionsResponse,
  parseJsonBody,
} from "@/lib/http";
import { requireAuth } from "@/lib/jwt";
import { patchMeAddressController } from "@/controllers/me";

export async function OPTIONS() {
  return optionsResponse();
}

export async function PATCH(request: Request) {
  try {
    const { userId } = await requireAuth(request);
    const body = await parseJsonBody(request);
    const updatedUser = await patchMeAddressController(userId, body);
    return jsonResponse(updatedUser, 200);
  } catch (error) {
    return handleError(error);
  }
}
