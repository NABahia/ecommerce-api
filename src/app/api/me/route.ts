import {
  handleError,
  jsonResponse,
  optionsResponse,
  parseJsonBody,
} from "@/lib/http";
import { requireAuth } from "@/lib/jwt";
import { getMeController, patchMeController } from "@/controllers/me";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: Request) {
  try {
    const { userId } = await requireAuth(request);
    const user = await getMeController(userId);
    return jsonResponse(user, 200);
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { userId } = await requireAuth(request);
    const body = await parseJsonBody(request);
    const updatedUser = await patchMeController(userId, body);
    return jsonResponse(updatedUser, 200);
  } catch (error) {
    return handleError(error);
  }
}
