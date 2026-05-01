import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Printer,
  CheckSquare,
  Archive,
  Loader2,
  Trash2,
  Copy,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/products/StatusBadge";
import { QRLabel } from "@/components/products/QRLabel";
import { SoldDialog } from "@/components/products/SoldDialog";
import { formatMoney, formatDateTime } from "@/lib/format";
import { useSettings } from "@/contexts/SettingsContext";
import { useAuth } from "@/contexts/AuthContext";
import {
  emitInventoryUpdated,
  getProductDetailsPath,
  getProductDetailsUrl,
  INVENTORY_UPDATED_EVENT,
  type ProductRow,
  type SaleRow,
} from "@/lib/inventory";

const Field = ({ label, value }: { label: string; value: ReactNode }) => (
  <div>
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="font-medium">{value || "-"}</div>
  </div>
);

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { settings } = useSettings();
  const { user, isAdmin } = useAuth();
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [sale, setSale] = useState<SaleRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [soldOpen, setSoldOpen] = useState(false);
  const [showLabel, setShowLabel] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    const [{ data: productRow }, { data: saleRow }] = await Promise.all([
      supabase.from("products").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("sales")
        .select("*")
        .eq("product_id", id)
        .order("sold_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    setProduct(productRow);
    setSale(saleRow);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();

    const handleInventoryUpdate = () => {
      void load();
    };

    window.addEventListener(INVENTORY_UPDATED_EVENT, handleInventoryUpdate);
    return () => {
      window.removeEventListener(INVENTORY_UPDATED_EVENT, handleInventoryUpdate);
    };
  }, [id, load]);

  useEffect(() => {
    if (params.get("print") !== "1" || !product) return;

    setShowLabel(true);
    const timer = window.setTimeout(() => {
      window.print();
      navigate(getProductDetailsPath(product.id), { replace: true });
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [navigate, params, product]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!product) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-xl font-semibold">Product not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The requested QeraMobiShop product could not be found.
        </p>
        <Button asChild className="mt-4">
          <Link to="/products">Back to Products</Link>
        </Button>
      </Card>
    );
  }

  const profit =
    sale?.profit ?? (product.sold_price ? Number(product.sold_price) - Number(product.purchase_price ?? 0) : null);
  const qrUrl = getProductDetailsUrl(product.id);

  const archive = async () => {
    if (!user) return;

    const { error } = await supabase
      .from("products")
      .update({ status: "Archived", updated_by: user.id })
      .eq("id", product.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await supabase.from("activity_logs").insert({
      action_type: "archived",
      product_id: product.id,
      user_id: user.id,
      description: `Archived ${product.product_name}`,
    });

    emitInventoryUpdated();
    toast.success("Product archived.");
  };

  const removeProduct = async () => {
    if (!confirm("Delete this product permanently?")) return;

    const { error } = await supabase.from("products").delete().eq("id", product.id);
    if (error) {
      toast.error(error.message);
      return;
    }

    emitInventoryUpdated();
    toast.success("Product deleted.");
    navigate("/products");
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild>
          <Link to="/products">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigate(`/products/${product.id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit Product
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setShowLabel(true);
              window.setTimeout(() => window.print(), 200);
            }}
          >
            <Printer className="mr-2 h-4 w-4" />
            Print QR Label
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(qrUrl);
              toast.success("Product link copied.");
            }}
          >
            <Link2 className="mr-2 h-4 w-4" />
            Copy Link
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(product.qr_code_value ?? "");
              toast.success("QR value copied.");
            }}
          >
            <Copy className="mr-2 h-4 w-4" />
            Copy QR Value
          </Button>
          <Button
            disabled={product.status === "Sold" || product.status === "Archived"}
            onClick={() => setSoldOpen(true)}
          >
            <CheckSquare className="mr-2 h-4 w-4" />
            {product.status === "Sold"
              ? "Already Sold"
              : product.status === "Archived"
                ? "Archived Product"
                : "Mark as Sold"}
          </Button>
          {product.status !== "Archived" && isAdmin && (
            <Button variant="outline" onClick={archive}>
              <Archive className="mr-2 h-4 w-4" />
              Archive Product
            </Button>
          )}
          {isAdmin && (
            <Button variant="outline" className="text-destructive" onClick={removeProduct}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)] no-print">
        <Card className="p-6">
          <div className="flex flex-wrap items-start gap-5">
            <div className="h-32 w-32 overflow-hidden rounded-lg bg-muted">
              {product.product_image_url && (
                <img
                  src={product.product_image_url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="min-w-[220px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold">{product.product_name}</h1>
                <StatusBadge status={product.status} />
              </div>
              <p className="mt-1 text-muted-foreground">
                {[product.brand, product.model, product.category]
                  .filter(Boolean)
                  .join(" / ")}
              </p>
              <div className="mt-3 text-3xl font-bold text-primary">
                {formatMoney(product.selling_price, settings.currency)}
              </div>
              {product.sold_price && (
                <div className="mt-2 text-sm">
                  Sold for{" "}
                  <strong>{formatMoney(product.sold_price, settings.currency)}</strong>
                  {profit !== null && (
                    <span
                      className={`ml-2 ${
                        Number(profit) >= 0 ? "text-success" : "text-destructive"
                      }`}
                    >
                      Profit {formatMoney(profit, settings.currency)}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            <Field
              label="IMEI / Serial"
              value={<span className="font-mono text-sm">{product.imei_or_serial}</span>}
            />
            <Field label="Condition" value={product.condition} />
            <Field label="Storage" value={product.storage} />
            <Field label="Color" value={product.color} />
            <Field label="Category" value={product.category} />
            <Field label="Supplier" value={product.supplier} />
            <Field
              label="Purchase Price"
              value={formatMoney(product.purchase_price, settings.currency)}
            />
            <Field label="Created" value={formatDateTime(product.created_at)} />
            <Field label="QR Value" value={product.qr_code_value} />
            {product.sold_at && <Field label="Sold At" value={formatDateTime(product.sold_at)} />}
          </div>

          {product.notes && (
            <div className="mt-5 rounded-lg bg-muted p-3 text-sm">
              <div className="mb-1 text-xs text-muted-foreground">Notes</div>
              {product.notes}
            </div>
          )}

          {sale && (
            <div className="mt-5 rounded-lg border border-border p-4">
              <div className="mb-3 text-sm font-semibold">Sale details</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Buyer Name" value={sale.buyer_name || "-"} />
                <Field label="Buyer Phone" value={sale.buyer_phone || "-"} />
                <Field
                  label="Sold Price"
                  value={formatMoney(sale.sold_price, settings.currency)}
                />
                <Field label="Profit" value={formatMoney(sale.profit, settings.currency)} />
              </div>
              {sale.sale_notes && (
                <div className="mt-3 text-sm text-muted-foreground">{sale.sale_notes}</div>
              )}
            </div>
          )}
        </Card>

        <Card className="flex flex-col items-center p-6 text-center">
          <h2 className="mb-3 font-semibold">Print QR Label</h2>
          <QRLabel
            value={qrUrl}
            qrCodeValue={product.qr_code_value}
            shopName={settings.shop_name}
            productName={product.product_name}
            model={product.model}
            imei={product.imei_or_serial}
            labelText={settings.label_text}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            Scan to open the exact QeraMobiShop product page and manage stock instantly.
          </p>
        </Card>
      </div>

      {showLabel && (
        <div className="print-area p-4">
          <QRLabel
            value={qrUrl}
            qrCodeValue={product.qr_code_value}
            shopName={settings.shop_name}
            productName={product.product_name}
            model={product.model}
            imei={product.imei_or_serial}
            labelText={settings.label_text}
          />
        </div>
      )}

      <SoldDialog
        product={product}
        open={soldOpen}
        onOpenChange={setSoldOpen}
        onSuccess={() => {
          setSoldOpen(false);
          void load();
        }}
      />
    </div>
  );
};

export default ProductDetails;
