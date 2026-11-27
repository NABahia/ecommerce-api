import { algoliasearch, type Algoliasearch } from "algoliasearch";
import { ApiError } from "./http";
import type { Product } from "./airtable";

let cachedClient: Algoliasearch | null = null;

function getAlgoliaConfig() {
  const appId = process.env.ALGOLIA_APP_ID;
  const apiKey = process.env.ALGOLIA_API_KEY;
  const indexName = process.env.ALGOLIA_INDEX_NAME || "products";

  if (!appId || !apiKey) {
    throw new ApiError(
      500,
      "Algolia is not configured. Set ALGOLIA_APP_ID and ALGOLIA_API_KEY."
    );
  }

  return { appId, apiKey, indexName };
}

export function getAlgoliaClient(): {
  client: Algoliasearch;
  indexName: string;
} {
  const { appId, apiKey, indexName } = getAlgoliaConfig();
  if (!cachedClient) {
    cachedClient = algoliasearch(appId, apiKey);
  }
  return { client: cachedClient, indexName };
}

export async function syncProductsToAlgolia(
  products: Product[]
): Promise<{ syncedCount: number; indexName: string }> {
  const { client, indexName } = getAlgoliaClient();

  // Configure filterable attributes so stock checks work cleanly in Algolia
  await client.setSettings({
    indexName,
    indexSettings: {
      searchableAttributes: ["title", "description", "category"],
      attributesForFaceting: ["filterOnly(inStock)", "category"],
    },
  });

  const objects = products.map((product) => ({
    objectID: product.objectID,
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    currency: product.currency,
    stock: product.stock,
    inStock: product.inStock,
    category: product.category ?? null,
    images: product.images,
  }));

  if (objects.length > 0) {
    await client.saveObjects({
      indexName,
      objects,
    });
  }

  return { syncedCount: objects.length, indexName };
}

export interface SearchProductsResult {
  results: Product[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

export async function searchAlgoliaProducts(params: {
  query: string;
  offset: number;
  limit: number;
  onlyInStock?: boolean;
}): Promise<SearchProductsResult> {
  const { client, indexName } = getAlgoliaClient();

  const response = await client.searchSingleIndex<Product>({
    indexName,
    searchParams: {
      query: params.query,
      offset: params.offset,
      length: params.limit,
      ...(params.onlyInStock !== false ? { filters: "inStock:true AND stock > 0" } : {}),
    },
  });

  return {
    results: response.hits.map((hit) => ({
      objectID: hit.objectID,
      id: hit.id || hit.objectID,
      title: hit.title,
      description: hit.description,
      price: hit.price,
      currency: hit.currency,
      stock: hit.stock,
      inStock: hit.inStock,
      ...(hit.category ? { category: hit.category } : {}),
      images: hit.images ?? [],
    })),
    pagination: {
      offset: params.offset,
      limit: params.limit,
      total: response.nbHits ?? 0,
    },
  };
}

export async function getAlgoliaProductById(id: string): Promise<Product | null> {
  const { client, indexName } = getAlgoliaClient();

  try {
    const obj = (await client.getObject({
      indexName,
      objectID: id,
    })) as unknown as Product;

    return {
      objectID: obj.objectID || id,
      id: obj.id || obj.objectID || id,
      title: obj.title,
      description: obj.description,
      price: obj.price,
      currency: obj.currency,
      stock: obj.stock,
      inStock: obj.inStock,
      ...(obj.category ? { category: obj.category } : {}),
      images: obj.images ?? [],
    };
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 404) {
      return null;
    }
    throw err;
  }
}

export async function listAlgoliaProductIds(): Promise<string[]> {
  const { client, indexName } = getAlgoliaClient();
  const ids: string[] = [];

  await client.browseObjects<Product>({
    indexName,
    browseParams: {
      attributesToRetrieve: ["objectID"],
    },
    aggregator: (res) => {
      for (const hit of res.hits) {
        ids.push(hit.objectID);
      }
    },
  });

  return ids;
}
