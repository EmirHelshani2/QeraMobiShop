import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Eye,
  Pencil,
  Printer,
  CheckSquare,
  Archive,
  Loader2,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/products/StatusBadge";
import { SoldDialog } from "@/components/products/SoldDialog";
import { formatMoney } from "@/lib/format";
import { useSettings } from "@/contexts/SettingsContext";
import { useAuth } from "@/contexts/AuthContext";
import {
  emitInventoryUpdated,
  getProductDetailsPath,
  INVENTORY_UPDATED_EVENT,
  type ProductRow,
} from "@/lib/inventory";

const Products = () => {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const { user, isAdmin } = useAuth();
  const [items, setItems] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");
  const [soldFor, setSoldFor] = useState<ProductRow | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();

    const handleInventoryUpdate = () => {
      void load();
    };

    window.addEventListener(INVENTORY_UPDATED_EVENT, handleInventoryUpdate);
    return () => {
      window.removeEventListener(INVENTORY_UPDATED_EVENT, handleInventoryUpdate);
    };
  }, []);

  const categories = useMemo(
    () =>
      Array.from(new Set(items.map((item) => item.category).filter(Boolean))).sort(),
    [items],
  );

  const filtered = useMemo(() => {
    let results = items;

    if (query) {
      const text = query.toLowerCase();
      results = results.filter((item) =>
        [
          item.product_name,
          item.brand,
          item.model,
          item.imei_or_serial,
          item.category,
        ].some((value) => (value ?? "").toLowerCase().includes(text)),
      );
    }

    if (status !== "all") {
      results = results.filter((item) => item.status === status);
    }

    if (category !== "all") {
      results = results.filter((item) => item.category === category);
    }

    const sorters: Record<string, (a: ProductRow, b: ProductRow) => number> = {
      newest: (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
      price_high: (a, b) => Number(b.selling_price) - Number(a.selling_price),
      price_low: (a, b) => Number(a.selling_price) - Number(b.selling_price),
      name: (a, b) => a.product_name.localeCompare(b.product_name),
      status: (a, b) => a.status.localeCompare(b.status),
    };

    return [...results].sort(sorters[sort] ?? sorters.newest);
  }, [category, items, query, sort, status]);

  const archive = async (product: ProductRow) => {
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Products</h1>
          <p className="text-muted-foreground">
            {filtered.length} of {items.length} items
          </p>
        </div>
        <Button asChild>
          <Link to="/products/add">
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Link>
        </Button>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name, brand, model, or IMEI"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="In Stock">In Stock</SelectItem>
              <SelectItem value="Reserved">Reserved</SelectItem>
              <SelectItem value="Sold">Sold</SelectItem>
              <SelectItem value="Archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((option) => (
                <SelectItem key={option} value={option ?? ""}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mt-3 flex justify-end">
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-full sm:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="price_high">Price: High to Low</SelectItem>
              <SelectItem value="price_low">Price: Low to High</SelectItem>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="status">Status</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <Package className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
          <h3 className="mb-1 font-semibold">No products found</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Try adjusting your filters or add a new QeraMobiShop product.
          </p>
          <Button asChild>
            <Link to="/products/add">
              <Plus className="mr-2 h-4 w-4" />
              Add Product
            </Link>
          </Button>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {filtered.map((product) => (
              <Card key={product.id} className="space-y-3 p-4">
                <div className="flex gap-3">
                  <div className="h-16 w-16 overflow-hidden rounded-md bg-muted">
                    {product.product_image_url && (
                      <img
                        src={product.product_image_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={getProductDetailsPath(product.id)}
                        className="truncate font-semibold hover:text-primary"
                      >
                        {product.product_name}
                      </Link>
                      <StatusBadge status={product.status} />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {[product.brand, product.model, product.category]
                        .filter(Boolean)
                        .join(" / ")}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-primary">
                      {formatMoney(product.selling_price, settings.currency)}
                    </div>
                    <div className="mt-1 text-xs font-mono text-muted-foreground">
                      {product.imei_or_serial || "-"}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(getProductDetailsPath(product.id))}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/products/${product.id}/edit`)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`${getProductDetailsPath(product.id)}?print=1`)}
                  >
                    <Printer className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    disabled={product.status === "Sold" || product.status === "Archived"}
                    onClick={() => setSoldFor(product)}
                  >
                    <CheckSquare className="h-4 w-4" />
                  </Button>
                </div>

                {isAdmin && product.status !== "Archived" && (
                  <Button
                    variant="ghost"
                    className="w-full justify-center text-muted-foreground"
                    onClick={() => archive(product)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive Product
                  </Button>
                )}
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">IMEI / Serial</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((product) => (
                    <tr key={product.id} className="border-t border-border hover:bg-muted/30">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 overflow-hidden rounded bg-muted">
                            {product.product_image_url && (
                              <img
                                src={product.product_image_url}
                                className="h-full w-full object-cover"
                                alt=""
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={getProductDetailsPath(product.id)}
                              className="block truncate font-medium hover:text-primary"
                            >
                              {product.product_name}
                            </Link>
                            <div className="text-xs text-muted-foreground">
                              {[product.brand, product.model].filter(Boolean).join(" / ")}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-muted-foreground">{product.category || "-"}</td>
                      <td className="p-3 font-mono text-xs">{product.imei_or_serial || "-"}</td>
                      <td className="p-3 font-semibold">
                        {formatMoney(product.selling_price, settings.currency)}
                      </td>
                      <td className="p-3">
                        <StatusBadge status={product.status} />
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => navigate(getProductDetailsPath(product.id))}
                            aria-label={`View ${product.product_name}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => navigate(`/products/${product.id}/edit`)}
                            aria-label={`Edit ${product.product_name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => navigate(`${getProductDetailsPath(product.id)}?print=1`)}
                            aria-label={`Print QR for ${product.product_name}`}
                          >
                            <Printer className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={
                              product.status === "Sold" || product.status === "Archived"
                            }
                            onClick={() => setSoldFor(product)}
                            aria-label={`Mark ${product.product_name} as sold`}
                          >
                            <CheckSquare className="h-4 w-4" />
                          </Button>
                          {product.status !== "Archived" && isAdmin && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => archive(product)}
                              aria-label={`Archive ${product.product_name}`}
                            >
                              <Archive className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {soldFor && (
        <SoldDialog
          product={soldFor}
          open={!!soldFor}
          onOpenChange={(value) => {
            if (!value) setSoldFor(null);
          }}
          onSuccess={() => setSoldFor(null)}
        />
      )}
    </div>
  );
};

export default Products;
