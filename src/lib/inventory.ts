import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

export const SHOP_NAME = "QeraMobiShop";
export const APP_NAME = "QeraMobiShop Stock Manager";
export const APP_SUBTITLE = "Smart stock, QR scanning, and sales tracking for QeraMobiShop.";
export const DEFAULT_LABEL_TEXT = "Scan to manage product";
export const INVENTORY_UPDATED_EVENT = "inventory:updated";

export type ProductRow = Tables<"products">;
export type SaleRow = Tables<"sales">;

type DemoSeed = Omit<
  TablesInsert<"products">,
  "id" | "created_by" | "updated_by" | "qr_code_value"
> & {
  imei_or_serial: string;
  sale?: Omit<TablesInsert<"sales">, "id" | "product_id" | "sold_by">;
};

const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

export const demoProductSeeds: DemoSeed[] = [
  {
    product_name: "iPhone 15 Pro Max",
    brand: "Apple",
    model: "15 Pro Max",
    category: "Phone",
    imei_or_serial: "QERA-IP15PM-001",
    condition: "Like New",
    storage: "256GB",
    color: "Natural Titanium",
    purchase_price: 850,
    selling_price: 980,
    status: "In Stock",
    supplier: `${SHOP_NAME} Supplier`,
    notes: "Demo product for QR testing",
  },
  {
    product_name: "iPhone 14 Pro",
    brand: "Apple",
    model: "14 Pro",
    category: "Phone",
    imei_or_serial: "QERA-IP14P-002",
    condition: "Used",
    storage: "128GB",
    color: "Deep Purple",
    purchase_price: 620,
    selling_price: 750,
    status: "In Stock",
    supplier: `${SHOP_NAME} Supplier`,
    notes: "Demo product for QR testing",
  },
  {
    product_name: "Samsung Galaxy S24 Ultra",
    brand: "Samsung",
    model: "S24 Ultra",
    category: "Phone",
    imei_or_serial: "QERA-S24U-003",
    condition: "New",
    storage: "512GB",
    color: "Titanium Black",
    purchase_price: 780,
    selling_price: 930,
    status: "Reserved",
    supplier: `${SHOP_NAME} Supplier`,
    notes: "Demo product for QR testing",
  },
  {
    product_name: "AirPods Pro 2",
    brand: "Apple",
    model: "AirPods Pro 2",
    category: "Accessories",
    imei_or_serial: "QERA-APP2-004",
    condition: "New",
    storage: "N/A",
    color: "White",
    purchase_price: 120,
    selling_price: 170,
    status: "In Stock",
    supplier: `${SHOP_NAME} Supplier`,
    notes: "Demo accessory product",
  },
  {
    product_name: "MagSafe Power Bank",
    brand: "Generic",
    model: "MagSafe 5000mAh",
    category: "Accessories",
    imei_or_serial: "QERA-MSPB-005",
    condition: "New",
    storage: "N/A",
    color: "White",
    purchase_price: 18,
    selling_price: 35,
    status: "In Stock",
    supplier: `${SHOP_NAME} Supplier`,
    notes: "Demo accessory product",
  },
  {
    product_name: "iPhone 13",
    brand: "Apple",
    model: "13",
    category: "Phone",
    imei_or_serial: "QERA-IP13-006",
    condition: "Used",
    storage: "128GB",
    color: "Midnight",
    purchase_price: 360,
    selling_price: 450,
    sold_price: 430,
    status: "Sold",
    supplier: `${SHOP_NAME} Supplier`,
    notes: "Demo sold product",
    sold_at: oneDayAgo,
    sale: {
      sold_price: 430,
      purchase_price: 360,
      profit: 70,
      buyer_name: "Demo Customer",
      buyer_phone: "+383 49 000 000",
      sale_notes: "Demo sold product",
      sold_at: oneDayAgo,
    },
  },
];

export const demoSerials = demoProductSeeds.map((seed) => seed.imei_or_serial);

export const createProductQrValue = (productId: string) => `product-${productId}`;

export const getProductDetailsPath = (productId: string) => `/product/${productId}`;

export const getProductDetailsUrl = (productId: string, origin = window.location.origin) =>
  `${origin}${getProductDetailsPath(productId)}`;

export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());

export const extractProductIdFromValue = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (isUuid(trimmed)) return trimmed;

  const matchedPath = trimmed.match(/\/product[s]?\/([0-9a-f-]{36})(?:[/?#]|$)/i);
  if (matchedPath?.[1]) return matchedPath[1];

  try {
    const parsed = new URL(trimmed);
    const routeMatch = parsed.pathname.match(/\/product[s]?\/([0-9a-f-]{36})(?:[/?#]|$)/i);
    return routeMatch?.[1] ?? null;
  } catch {
    return null;
  }
};

export const emitInventoryUpdated = () => {
  window.dispatchEvent(new CustomEvent(INVENTORY_UPDATED_EVENT));
};

export const resolveProductFromQrInput = async (input: string) => {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const productId = extractProductIdFromValue(trimmed);
  if (productId) {
    const { data: byId } = await supabase
      .from("products")
      .select("*")
      .eq("id", productId)
      .maybeSingle();
    if (byId) return byId;
  }

  const { data: byQrValue } = await supabase
    .from("products")
    .select("*")
    .eq("qr_code_value", trimmed)
    .maybeSingle();

  return byQrValue ?? null;
};

export const ensureDemoData = async (
  userId: string,
  options: { onlyWhenEmpty?: boolean } = {},
) => {
  const { onlyWhenEmpty = false } = options;

  if (onlyWhenEmpty) {
    const { count } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true });

    if ((count ?? 0) > 0) {
      const { data: demoRows } = await supabase
        .from("products")
        .select("id")
        .in("imei_or_serial", demoSerials)
        .limit(1);

      return {
        insertedProducts: 0,
        hasDemoData: (demoRows?.length ?? 0) > 0,
      };
    }
  }

  const { data: existingProducts, error: existingProductsError } = await supabase
    .from("products")
    .select("id, imei_or_serial, product_name, purchase_price, sold_price, sold_at, status, qr_code_value")
    .in("imei_or_serial", demoSerials);

  if (existingProductsError) throw existingProductsError;

  const existingBySerial = new Map(
    (existingProducts ?? [])
      .filter((product) => product.imei_or_serial)
      .map((product) => [product.imei_or_serial as string, product]),
  );

  const missingSeeds = demoProductSeeds.filter(
    (seed) => !existingBySerial.has(seed.imei_or_serial),
  );

  const insertPayloads = missingSeeds.map((seed) => {
    const id = crypto.randomUUID();
    return {
      ...seed,
      id,
      qr_code_value: createProductQrValue(id),
      created_by: userId,
      updated_by: userId,
    };
  });

  let insertedProducts: ProductRow[] = [];

  if (insertPayloads.length > 0) {
    const { data, error } = await supabase
      .from("products")
      .insert(
        insertPayloads.map(({ sale: _sale, ...product }) => product),
      )
      .select("*");

    if (error) throw error;
    insertedProducts = data ?? [];

    if (insertedProducts.length > 0) {
      await supabase.from("activity_logs").insert(
        insertedProducts.map((product) => ({
          action_type: "created",
          product_id: product.id,
          user_id: userId,
          description: `Added ${product.product_name}`,
        })),
      );
    }
  }

  const { data: refreshedProducts, error: refreshedProductsError } = await supabase
    .from("products")
    .select("*")
    .in("imei_or_serial", demoSerials);

  if (refreshedProductsError) throw refreshedProductsError;

  const productsBySerial = new Map(
    (refreshedProducts ?? [])
      .filter((product) => product.imei_or_serial)
      .map((product) => [product.imei_or_serial as string, product]),
  );

  const qrFixes = (refreshedProducts ?? []).filter(
    (product) => product.qr_code_value !== createProductQrValue(product.id),
  );

  if (qrFixes.length > 0) {
    await Promise.all(
      qrFixes.map((product) =>
        supabase
          .from("products")
          .update({
            qr_code_value: createProductQrValue(product.id),
            updated_by: userId,
          })
          .eq("id", product.id),
      ),
    );
  }

  const soldDemoProduct = productsBySerial.get("QERA-IP13-006");

  if (soldDemoProduct) {
    const soldSeed = demoProductSeeds.find(
      (seed) => seed.imei_or_serial === "QERA-IP13-006",
    );

    const { data: existingSale } = await supabase
      .from("sales")
      .select("id")
      .eq("product_id", soldDemoProduct.id)
      .maybeSingle();

    if (!existingSale && soldSeed?.sale) {
      const { error: saleError } = await supabase.from("sales").insert({
        product_id: soldDemoProduct.id,
        sold_by: userId,
        ...soldSeed.sale,
      });

      if (saleError) throw saleError;

      await supabase.from("activity_logs").insert({
        action_type: "sold",
        product_id: soldDemoProduct.id,
        user_id: userId,
        description: `Sold ${soldDemoProduct.product_name} for ${soldSeed.sale.sold_price}`,
      });
    }
  }

  return {
    insertedProducts: insertedProducts.length,
    hasDemoData: (refreshedProducts?.length ?? 0) > 0,
  };
};
