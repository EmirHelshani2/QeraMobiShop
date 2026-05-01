import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  CheckCircle2,
  Clock,
  ShoppingBag,
  DollarSign,
  TrendingUp,
  PlusCircle,
  ScanLine,
  History,
  Boxes,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { useSettings } from "@/contexts/SettingsContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/products/StatusBadge";
import { TestingChecklist } from "@/components/dashboard/TestingChecklist";
import { formatMoney, formatDateTime } from "@/lib/format";
import {
  APP_NAME,
  APP_SUBTITLE,
  demoSerials,
  emitInventoryUpdated,
  ensureDemoData,
  getProductDetailsPath,
  INVENTORY_UPDATED_EVENT,
} from "@/lib/inventory";

interface Stats {
  total: number;
  inStock: number;
  reserved: number;
  sold: number;
  stockValue: number;
  salesValue: number;
  profit: number;
}

type ActivityRow = Tables<"activity_logs">;
type SaleWithProduct = Tables<"sales"> & {
  products: Pick<ProductRow, "product_name" | "brand" | "model" | "imei_or_serial"> | null;
};
type ChartPoint = { date: string; sales: number; profit: number };

const Dashboard = () => {
  const { settings } = useSettings();
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats>({
    total: 0,
    inStock: 0,
    reserved: 0,
    sold: 0,
    stockValue: 0,
    salesValue: 0,
    profit: 0,
  });
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [recentSales, setRecentSales] = useState<SaleWithProduct[]>([]);
  const [recentProducts, setRecentProducts] = useState<ProductRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [chart, setChart] = useState<ChartPoint[]>([]);
  const [demoLoaded, setDemoLoaded] = useState(false);

  const load = async () => {
    setLoading(true);

    const [{ data: products }, { data: sales }, { data: logs }] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase
        .from("sales")
        .select("*, products(product_name, brand, model, imei_or_serial)")
        .order("sold_at", { ascending: false })
        .limit(12),
      supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const productRows = products ?? [];
    const saleRows = (sales ?? []) as SaleWithProduct[];
    const activeProducts = productRows.filter(
      (product) => product.status === "In Stock" || product.status === "Reserved",
    );

    setStats({
      total: productRows.length,
      inStock: productRows.filter((product) => product.status === "In Stock").length,
      reserved: productRows.filter((product) => product.status === "Reserved").length,
      sold: productRows.filter((product) => product.status === "Sold").length,
      stockValue: activeProducts.reduce(
        (total, product) => total + Number(product.selling_price || 0),
        0,
      ),
      salesValue: saleRows.reduce(
        (total, sale) => total + Number(sale.sold_price || 0),
        0,
      ),
      profit: saleRows.reduce((total, sale) => total + Number(sale.profit || 0), 0),
    });
    setRecentSales(saleRows.slice(0, 5));
    setRecentProducts(productRows.slice(0, 5));
    setActivity(logs ?? []);
    setDemoLoaded(
      productRows.some((product) =>
        demoSerials.includes(product.imei_or_serial ?? ""),
      ),
    );

    const lastSevenDays: Record<string, { date: string; sales: number; profit: number }> = {};
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      const key = day.toISOString().slice(0, 10);
      lastSevenDays[key] = {
        date: day.toLocaleDateString(undefined, { weekday: "short" }),
        sales: 0,
        profit: 0,
      };
    }

    saleRows.forEach((sale) => {
      const key = (sale.sold_at || "").slice(0, 10);
      if (lastSevenDays[key]) {
        lastSevenDays[key].sales += Number(sale.sold_price || 0);
        lastSevenDays[key].profit += Number(sale.profit || 0);
      }
    });

    setChart(Object.values(lastSevenDays));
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

  const handleSeedDemoData = async () => {
    if (!user) return;

    setSeeding(true);
    try {
      const result = await ensureDemoData(user.id);
      emitInventoryUpdated();
      toast.success(
        result.insertedProducts > 0
          ? "QeraMobiShop demo data loaded."
          : "QeraMobiShop demo data is already available.",
      );
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Could not load demo data.",
      );
    } finally {
      setSeeding(false);
    }
  };

  const cards = [
    {
      label: "Total Products",
      value: stats.total,
      icon: Boxes,
      color: "text-primary bg-primary/10",
    },
    {
      label: "In Stock",
      value: stats.inStock,
      icon: CheckCircle2,
      color: "text-success bg-success/10",
    },
    {
      label: "Reserved",
      value: stats.reserved,
      icon: Clock,
      color: "text-warning bg-warning/10",
    },
    {
      label: "Sold Products",
      value: stats.sold,
      icon: ShoppingBag,
      color: "text-info bg-info/10",
    },
    {
      label: "Total Stock Value",
      value: formatMoney(stats.stockValue, settings.currency),
      icon: Package,
      color: "text-primary bg-primary/10",
    },
    {
      label: "Total Sales Revenue",
      value: formatMoney(stats.salesValue, settings.currency),
      icon: DollarSign,
      color: "text-info bg-info/10",
    },
    {
      label: "Total Profit",
      value: formatMoney(stats.profit, settings.currency),
      icon: TrendingUp,
      color: "text-success bg-success/10",
    },
    {
      label: "Recent Sales",
      value: recentSales.length,
      icon: History,
      color: "text-warning bg-warning/10",
    },
  ];

  const checklistItems = useMemo(
    () => [
      { label: "Add a product", complete: stats.total > 0 },
      { label: "Print QR label", complete: recentProducts.length > 0 },
      { label: "Scan QR code", complete: recentProducts.length > 0 },
      { label: "Edit product", complete: activity.some((item) => item.action_type === "updated") },
      { label: "Mark product as sold", complete: activity.some((item) => item.action_type === "sold") },
      { label: "View sale in Sales History", complete: recentSales.length > 0 },
      { label: "Check dashboard statistics", complete: stats.total > 0 },
    ],
    [activity, recentProducts.length, recentSales.length, stats.total],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">{APP_NAME}</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">{APP_SUBTITLE}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/products/add">
              <PlusCircle className="mr-2 h-4 w-4" />
              Add Product
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/scan">
              <ScanLine className="mr-2 h-4 w-4" />
              Scan QR
            </Link>
          </Button>
        </div>
      </div>

      {demoLoaded && (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <div className="font-medium">Demo data loaded</div>
              <p className="text-sm text-muted-foreground">
                QeraMobiShop sample products are available for QR, sales, and dashboard testing.
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={handleSeedDemoData} disabled={seeding}>
            {seeding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reload missing demo data
          </Button>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {cards.map((card) => (
          <div key={card.label} className="stat-card">
            <div
              className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg ${card.color}`}
            >
              <card.icon className="h-5 w-5" />
            </div>
            <div className="mb-1 text-xs text-muted-foreground">{card.label}</div>
            <div className="truncate text-xl font-bold md:text-2xl">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Button asChild className="h-auto flex-col gap-2 py-4">
          <Link to="/products/add">
            <PlusCircle className="h-5 w-5" />
            <span>Add Product</span>
          </Link>
        </Button>
        <Button asChild variant="secondary" className="h-auto flex-col gap-2 py-4">
          <Link to="/scan">
            <ScanLine className="h-5 w-5" />
            <span>Scan QR</span>
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-auto flex-col gap-2 py-4">
          <Link to="/products">
            <Package className="h-5 w-5" />
            <span>Products</span>
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-auto flex-col gap-2 py-4">
          <Link to="/sales">
            <History className="h-5 w-5" />
            <span>Sales History</span>
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <Card className="p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Sales trend</h2>
              <p className="text-sm text-muted-foreground">Last 7 days</p>
            </div>
            {loading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  stroke="hsl(var(--success))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <TestingChecklist
          items={checklistItems}
          showSeedAction={!demoLoaded}
          loading={seeding}
          onSeedDemoData={handleSeedDemoData}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 md:p-6">
          <h2 className="mb-4 font-semibold">Latest products</h2>
          {recentProducts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No products yet. Add your first QeraMobiShop product to get started.
            </p>
          ) : (
            <ul className="space-y-3">
              {recentProducts.map((product) => (
                <li key={product.id} className="flex items-center gap-3">
                  <div className="h-10 w-10 overflow-hidden rounded-md bg-muted">
                    {product.product_image_url && (
                      <img
                        src={product.product_image_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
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
                  <StatusBadge status={product.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4 md:p-6">
          <h2 className="mb-4 font-semibold">Recent sales</h2>
          {recentSales.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No sales yet. Mark a product as sold to populate sales history.
            </p>
          ) : (
            <ul className="space-y-3">
              {recentSales.map((sale) => (
                <li key={sale.id} className="space-y-1">
                  <Link
                    to={getProductDetailsPath(sale.product_id)}
                    className="block font-medium hover:text-primary"
                  >
                    {sale.products?.product_name ?? "Unknown product"}
                  </Link>
                  <div className="text-sm font-semibold text-primary">
                    {formatMoney(sale.sold_price, settings.currency)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {sale.buyer_name || "Walk-in customer"} / {formatDateTime(sale.sold_at)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4 md:p-6">
          <h2 className="mb-4 font-semibold">Recent activity</h2>
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Activity appears here when products are added, edited, sold, or archived.
            </p>
          ) : (
            <ul className="space-y-3">
              {activity.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0 flex-1">{entry.description}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(entry.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
