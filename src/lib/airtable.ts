import { ApiError } from "./http";

export interface Product {
  objectID: string;
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  stock: number;
  inStock: boolean;
  category?: string;
  images: string[];
  rawFields?: Record<string, unknown>;
}

interface AirtableRecord {
  id: string;
  createdTime?: string;
  fields: Record<string, unknown>;
}

interface AirtableListResponse {
  records: AirtableRecord[];
  offset?: string;
}

function getAirtableConfig() {
  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  const productsTable = process.env.AIRTABLE_PRODUCTS_TABLE || "Products";
  const ordersTable = process.env.AIRTABLE_ORDERS_TABLE;

  if (!apiKey || !baseId) {
    throw new ApiError(
      500,
      "Airtable is not configured. Set AIRTABLE_API_KEY and AIRTABLE_BASE_ID."
    );
  }

  return { apiKey, baseId, productsTable, ordersTable };
}

function extractImages(fields: Record<string, unknown>): string[] {
  const candidate =
    fields.Images ?? fields.images ?? fields.Image ?? fields.image;
  if (!candidate) return [];

  if (typeof candidate === "string") {
    return [candidate];
  }

  if (Array.isArray(candidate)) {
    return candidate
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "url" in item) {
          const url = (item as { url?: unknown }).url;
          return typeof url === "string" ? url : null;
        }
        return null;
      })
      .filter((url): url is string => Boolean(url));
  }

  return [];
}

function normalizeAirtableProduct(record: AirtableRecord): Product {
  const f = record.fields ?? {};

  const title = String(
    f.Title ?? f.title ?? f.Name ?? f.name ?? "Producto sin título"
  );
  const description = String(
    f.Description ?? f.description ?? f.Notes ?? ""
  );

  const rawPrice =
    f.Price ?? f.price ?? f["Unit cost"] ?? f["Unit Cost"] ?? 0;
  const price = Number(rawPrice) || 0;

  const currency = String(
    f.Currency ?? f.currency ?? process.env.MP_CURRENCY_ID ?? "ARS"
  );

  const rawStock = f.Stock ?? f.stock;
  const rawInStock = f["In stock"] ?? f["In Stock"] ?? f.inStock;

  let stock: number;
  let inStock: boolean;

  if (typeof rawStock === "number") {
    stock = rawStock;
    inStock = rawInStock !== undefined ? Boolean(rawInStock) && stock > 0 : stock > 0;
  } else if (typeof rawStock === "string" && rawStock.trim() !== "") {
    stock = Number(rawStock) || 0;
    inStock = rawInStock !== undefined ? Boolean(rawInStock) && stock > 0 : stock > 0;
  } else if (rawInStock !== undefined) {
    inStock = Boolean(rawInStock);
    stock = inStock ? 1 : 0;
  } else {
    stock = 1;
    inStock = true;
  }

  const category =
    typeof (f.Category ?? f.category ?? f.Type ?? f.type) === "string"
      ? String(f.Category ?? f.category ?? f.Type ?? f.type)
      : undefined;

  return {
    objectID: record.id,
    id: record.id,
    title,
    description,
    price,
    currency,
    stock,
    inStock,
    ...(category ? { category } : {}),
    images: extractImages(f),
    rawFields: f,
  };
}

export async function fetchAllAirtableProducts(): Promise<Product[]> {
  const { apiKey, baseId, productsTable } = getAirtableConfig();
  const products: Product[] = [];
  let offset: string | undefined;

  do {
    const url = new URL(
      `https://api.airtable.com/v0/${encodeURIComponent(baseId)}/${encodeURIComponent(productsTable)}`
    );
    url.searchParams.set("pageSize", "100");
    if (offset) {
      url.searchParams.set("offset", offset);
    }

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text();
      throw new ApiError(
        502,
        `Airtable error fetching products (${res.status})`,
        body
      );
    }

    const data = (await res.json()) as AirtableListResponse;
    products.push(...data.records.map(normalizeAirtableProduct));
    offset = data.offset;
  } while (offset);

  return products;
}

export async function fetchAirtableProductById(
  id: string
): Promise<Product | null> {
  const { apiKey, baseId, productsTable } = getAirtableConfig();
  const url = `https://api.airtable.com/v0/${encodeURIComponent(baseId)}/${encodeURIComponent(productsTable)}/${encodeURIComponent(id)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    cache: "no-store",
  });

  if (res.status === 404) {
    return null;
  }

  if (!res.ok) {
    const body = await res.text();
    throw new ApiError(
      502,
      `Airtable error fetching product ${id} (${res.status})`,
      body
    );
  }

  const record = (await res.json()) as AirtableRecord;
  return normalizeAirtableProduct(record);
}

export async function createAirtableOrderNotification(params: {
  orderId: string;
  paymentId: string;
  buyerEmail: string;
  productId: string;
  productTitle: string;
  price: number;
  currency: string;
  status: string;
}): Promise<boolean> {
  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  const ordersTable = process.env.AIRTABLE_ORDERS_TABLE;

  if (!apiKey || !baseId || !ordersTable) {
    return false;
  }

  const url = `https://api.airtable.com/v0/${encodeURIComponent(baseId)}/${encodeURIComponent(ordersTable)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: {
        OrderId: params.orderId,
        PaymentId: params.paymentId,
        BuyerEmail: params.buyerEmail,
        ProductId: params.productId,
        ProductTitle: params.productTitle,
        Price: params.price,
        Currency: params.currency,
        Status: params.status,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(
      `[Airtable OrdersLog Warning] Failed to create internal log (${res.status}):`,
      body
    );
    return false;
  }

  return true;
}
