import {
  fetchAirtableProductById,
  fetchAllAirtableProducts,
  type Product,
} from "@/lib/airtable";
import {
  getAlgoliaProductById,
  listAlgoliaProductIds,
  searchAlgoliaProducts,
  syncProductsToAlgolia,
  type SearchProductsResult,
} from "@/lib/algolia";
import { ApiError } from "@/lib/http";

export async function syncCatalogModel() {
  const products = await fetchAllAirtableProducts();
  const syncResult = await syncProductsToAlgolia(products);

  return {
    synced: syncResult.syncedCount,
    indexName: syncResult.indexName,
    syncedAt: new Date().toISOString(),
  };
}

export async function searchProductsModel(params: {
  query: string;
  offset: number;
  limit: number;
}): Promise<SearchProductsResult> {
  return searchAlgoliaProducts({
    query: params.query,
    offset: params.offset,
    limit: params.limit,
    onlyInStock: true,
  });
}

export async function getProductByIdModel(id: string): Promise<Product> {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new ApiError(400, "Product id is required");
  }

  // Prefer Airtable directly for freshest stock and full fields; fallback to Algolia if Airtable is not set
  if (process.env.AIRTABLE_API_KEY && process.env.AIRTABLE_BASE_ID) {
    const airtableProduct = await fetchAirtableProductById(cleanId);
    if (airtableProduct) {
      return airtableProduct;
    }
  }

  if (process.env.ALGOLIA_APP_ID && process.env.ALGOLIA_API_KEY) {
    const algoliaProduct = await getAlgoliaProductById(cleanId);
    if (algoliaProduct) {
      return algoliaProduct;
    }
  }

  throw new ApiError(404, `Product '${cleanId}' not found`);
}

export async function listAllProductIdsModel(): Promise<string[]> {
  if (process.env.AIRTABLE_API_KEY && process.env.AIRTABLE_BASE_ID) {
    const products = await fetchAllAirtableProducts();
    return products.map((p) => p.id);
  }

  if (process.env.ALGOLIA_APP_ID && process.env.ALGOLIA_API_KEY) {
    return listAlgoliaProductIds();
  }

  throw new ApiError(
    500,
    "Neither Airtable nor Algolia is configured to list product IDs."
  );
}
