import {
  getProductByIdModel,
  listAllProductIdsModel,
  searchProductsModel,
  syncCatalogModel,
} from "@/models/products";
import { ApiError } from "@/lib/http";

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 10;

export async function syncProductsController(request: Request) {
  const configuredSecret = process.env.SYNC_SECRET;
  if (configuredSecret) {
    const provided =
      request.headers.get("x-sync-secret") ||
      new URL(request.url).searchParams.get("secret");
    if (provided !== configuredSecret) {
      throw new ApiError(401, "Invalid sync secret");
    }
  }

  return syncCatalogModel();
}

export async function searchProductsController(url: URL) {
  const query = (url.searchParams.get("q") ?? "").trim();

  const rawOffset = Number(url.searchParams.get("offset") ?? "0");
  const rawLimit = Number(
    url.searchParams.get("limit") ?? String(DEFAULT_LIMIT)
  );

  const offset =
    Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), MAX_LIMIT)
      : DEFAULT_LIMIT;

  return searchProductsModel({ query, offset, limit });
}

export async function getProductByIdController(id: string) {
  return getProductByIdModel(id);
}

export async function listAllProductIdsController() {
  const ids = await listAllProductIdsModel();
  return {
    ids,
    total: ids.length,
  };
}
