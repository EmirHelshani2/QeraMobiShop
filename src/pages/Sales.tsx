import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  DollarSign,
  TrendingUp,
  ShoppingBag,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatMoney, formatDate } from "@/lib/format";
import { useSettings } from "@/contexts/SettingsContext";
import { getProductDetailsPath, INVENTORY_UPDATED_EVENT } from "@/lib/inventory";

type SaleWithProduct = Tables<"sales"> & {
  products: {
    product_name: string | null;
    brand: string | null;
    model: string | null;
    imei_or_serial: string | null;
  } | null;
};

const Sales = () => {
  const { settings } = useSettings();
  const [rows, setRows] = useState<SaleWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("sales")
      .select("*, products(product_name, brand, model, imei_or_serial)")
      .order("sold_at", { ascending: false });
    setRows((data ?? []) as SaleWithProduct[]);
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

  const filtered = useMemo(() => {
    let results = rows;

    if (query) {
      const text = query.toLowerCase();
      results = results.filter((row) =>
        [
          row.products?.product_name,
          row.products?.brand,
          row.products?.model,
          row.products?.imei_or_serial,
          row.buyer_name,
          row.buyer_phone,
        ].some((value) => (value ?? "").toLowerCase().includes(text)),
      );
    }

    if (from) {
      results = results.filter((row) => row.sold_at >= from);
    }

    if (to) {
      results = results.filter((row) => row.sold_at <= `${to}T23:59:59`);
    }

    return results;
  }, [from, query, rows, to]);

  const total = filtered.length;
  const revenue = filtered.reduce((totalAmount, row) => totalAmount + Number(row.sold_price || 0), 0);
  const profit = filtered.reduce((totalAmount, row) => totalAmount + Number(row.profit || 0), 0);
  const avgProfit = total > 0 ? profit / total : 0;

  const stats = [
    {
      label: "Total Sales",
      value: total,
      icon: ShoppingBag,
      color: "text-primary bg-primary/10",
    },
    {
      label: "Revenue",
      value: formatMoney(revenue, settings.currency),
      icon: DollarSign,
      color: "text-info bg-info/10",
    },
    {
      label: "Profit",
      value: formatMoney(profit, settings.currency),
      icon: TrendingUp,
      color: "text-success bg-success/10",
    },
    {
      label: "Avg Profit",
      value: formatMoney(avgProfit, settings.currency),
      icon: TrendingUp,
      color: "text-warning bg-warning/10",
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Sales History</h1>
        <p className="text-muted-foreground">All recorded QeraMobiShop sales</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="stat-card">
            <div
              className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg ${stat.color}`}
            >
              <stat.icon className="h-5 w-5" />
            </div>
            <div className="mb-1 text-xs text-muted-foreground">{stat.label}</div>
            <div className="truncate text-xl font-bold">{stat.value}</div>
          </div>
        ))}
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search product or buyer"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">
          No sales recorded yet.
        </Card>
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {filtered.map((sale) => (
              <Card key={sale.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={getProductDetailsPath(sale.product_id)}
                      className="font-semibold hover:text-primary"
                    >
                      {sale.products?.product_name ?? "Unknown product"}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {[sale.products?.brand, sale.products?.model]
                        .filter(Boolean)
                        .join(" / ")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">
                      {formatMoney(sale.sold_price, settings.currency)}
                    </div>
                    <div
                      className={`text-xs ${
                        Number(sale.profit) >= 0 ? "text-success" : "text-destructive"
                      }`}
                    >
                      Profit {formatMoney(sale.profit, settings.currency)}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-mono text-muted-foreground">
                  {sale.products?.imei_or_serial || "-"}
                </div>
                <div className="text-sm text-muted-foreground">
                  {sale.buyer_name || "Walk-in customer"}
                  {sale.buyer_phone ? ` / ${sale.buyer_phone}` : ""}
                </div>
                <div className="text-xs text-muted-foreground">{formatDate(sale.sold_at)}</div>
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">IMEI / Serial</th>
                    <th className="p-3">Purchase</th>
                    <th className="p-3">Sold</th>
                    <th className="p-3">Profit</th>
                    <th className="p-3">Buyer</th>
                    <th className="p-3">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((sale) => (
                    <tr key={sale.id} className="border-t border-border hover:bg-muted/30">
                      <td className="p-3">
                        <Link
                          to={getProductDetailsPath(sale.product_id)}
                          className="font-medium hover:text-primary"
                        >
                          {sale.products?.product_name ?? "-"}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {[sale.products?.brand, sale.products?.model]
                            .filter(Boolean)
                            .join(" / ")}
                        </div>
                      </td>
                      <td className="p-3 font-mono text-xs">
                        {sale.products?.imei_or_serial ?? "-"}
                      </td>
                      <td className="p-3">
                        {formatMoney(sale.purchase_price, settings.currency)}
                      </td>
                      <td className="p-3 font-semibold">
                        {formatMoney(sale.sold_price, settings.currency)}
                      </td>
                      <td
                        className={`p-3 font-semibold ${
                          Number(sale.profit) >= 0 ? "text-success" : "text-destructive"
                        }`}
                      >
                        {formatMoney(sale.profit, settings.currency)}
                      </td>
                      <td className="p-3">
                        {sale.buyer_name ?? "-"}
                        {sale.buyer_phone && (
                          <div className="text-xs text-muted-foreground">
                            {sale.buyer_phone}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground">{formatDate(sale.sold_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};

export default Sales;
