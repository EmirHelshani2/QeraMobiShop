import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProductRow } from "@/lib/inventory";
import { emitInventoryUpdated } from "@/lib/inventory";

interface Props {
  product: ProductRow;
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onSuccess?: () => void;
}

export const SoldDialog = ({
  product,
  open,
  onOpenChange,
  onSuccess,
}: Props) => {
  const { user } = useAuth();
  const [soldPrice, setSoldPrice] = useState(String(product.selling_price ?? 0));
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    setSoldPrice(String(product.selling_price ?? 0));
    setBuyerName("");
    setBuyerPhone("");
    setNotes("");
  }, [open, product.id, product.selling_price]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error("You must be signed in to record a sale.");
      return;
    }

    if (product.status === "Sold" || product.status === "Archived") {
      toast.error(
        product.status === "Sold"
          ? "This product has already been sold."
          : "Archived products cannot be sold.",
      );
      return;
    }

    const price = Number(soldPrice);
    if (Number.isNaN(price) || price <= 0) {
      toast.error("Enter a valid sold price.");
      return;
    }

    setLoading(true);
    const profit = price - Number(product.purchase_price ?? 0);
    const now = new Date().toISOString();

    const { data: updatedProduct, error: updateError } = await supabase
      .from("products")
      .update({
        status: "Sold",
        sold_price: price,
        sold_at: now,
        updated_by: user.id,
      })
      .eq("id", product.id)
      .neq("status", "Sold")
      .select("id, product_name")
      .maybeSingle();

    if (updateError) {
      setLoading(false);
      toast.error(updateError.message);
      return;
    }

    if (!updatedProduct) {
      setLoading(false);
      toast.error("This product has already been sold.");
      return;
    }

    const { error: saleError } = await supabase.from("sales").insert({
      product_id: product.id,
      sold_price: price,
      purchase_price: product.purchase_price,
      profit,
      buyer_name: buyerName.trim() || null,
      buyer_phone: buyerPhone.trim() || null,
      sale_notes: notes.trim() || null,
      sold_by: user.id,
      sold_at: now,
    });

    if (saleError) {
      setLoading(false);
      toast.error(saleError.message);
      return;
    }

    await supabase.from("activity_logs").insert({
      action_type: "sold",
      product_id: product.id,
      user_id: user.id,
      description: `Sold ${product.product_name} for ${price}`,
    });

    setLoading(false);
    emitInventoryUpdated();
    toast.success("Product marked as sold.");
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mark as Sold</DialogTitle>
          <DialogDescription>
            Record the final sale details for {product.product_name}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label>Sold price *</Label>
            <Input
              type="number"
              step="0.01"
              value={soldPrice}
              onChange={(e) => setSoldPrice(e.target.value)}
              required
            />
          </div>
          <div>
            <Label>Buyer name</Label>
            <Input
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div>
            <Label>Buyer phone</Label>
            <Input
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Optional sale notes"
            />
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm sale
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
