import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Upload, X } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProductRow } from "@/lib/inventory";
import {
  createProductQrValue,
  emitInventoryUpdated,
  getProductDetailsPath,
} from "@/lib/inventory";

const schema = z.object({
  product_name: z.string().trim().min(1, "Product name is required").max(120),
  imei_or_serial: z.string().trim().max(80).optional().or(z.literal("")),
  purchase_price: z.coerce.number().min(0),
  selling_price: z.coerce.number().min(0),
});

const categoryOptions = ["Phone", "Accessories", "Tablet", "Smartwatch", "Other"];
const statusOptions = ["In Stock", "Reserved"];
const conditionOptions = ["New", "Like New", "Used", "Refurbished"];

interface Props {
  initial?: ProductRow | null;
  mode: "create" | "edit";
}

export const ProductForm = ({ initial, mode }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    product_name: initial?.product_name ?? "",
    brand: initial?.brand ?? "",
    model: initial?.model ?? "",
    category: initial?.category ?? "",
    imei_or_serial: initial?.imei_or_serial ?? "",
    condition: initial?.condition ?? "New",
    storage: initial?.storage ?? "",
    color: initial?.color ?? "",
    purchase_price: initial?.purchase_price?.toString() ?? "",
    selling_price: initial?.selling_price?.toString() ?? "",
    supplier: initial?.supplier ?? "",
    status: initial?.status ?? "In Stock",
    notes: initial?.notes ?? "",
    product_image_url: initial?.product_image_url ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const statusLocked = initial?.status === "Sold" || initial?.status === "Archived";
  const selectableStatuses = statusLocked
    ? [initial?.status ?? "In Stock"]
    : statusOptions;

  const updateField = (key: string, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error("You must be signed in to save products.");
      return;
    }

    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0].message);
      return;
    }

    setLoading(true);
    let imageUrl = form.product_image_url || null;

    if (file) {
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, file, { upsert: false });

      if (uploadError) {
        setLoading(false);
        toast.error(uploadError.message);
        return;
      }

      imageUrl = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    }

    const payload = {
      product_name: form.product_name.trim(),
      brand: form.brand.trim() || null,
      model: form.model.trim() || null,
      category: form.category.trim() || null,
      imei_or_serial: form.imei_or_serial.trim() || null,
      condition: form.condition || null,
      storage: form.storage.trim() || null,
      color: form.color.trim() || null,
      purchase_price: Number(form.purchase_price || 0),
      selling_price: Number(form.selling_price || 0),
      supplier: form.supplier.trim() || null,
      status: form.status,
      notes: form.notes.trim() || null,
      product_image_url: imageUrl,
    };

    if (mode === "create") {
      const id = crypto.randomUUID();
      const { data, error } = await supabase
        .from("products")
        .insert({
          ...payload,
          id,
          qr_code_value: createProductQrValue(id),
          created_by: user.id,
          updated_by: user.id,
        })
        .select("*")
        .single();

      setLoading(false);

      if (error) {
        toast.error(
          error.message.includes("duplicate")
            ? "IMEI or serial already exists."
            : error.message,
        );
        return;
      }

      await supabase.from("activity_logs").insert({
        action_type: "created",
        product_id: data.id,
        user_id: user.id,
        description: `Added ${data.product_name}`,
      });

      emitInventoryUpdated();
      toast.success("Product added to QeraMobiShop.");
      navigate(`${getProductDetailsPath(data.id)}?print=1`);
      return;
    }

    const { error } = await supabase
      .from("products")
      .update({
        ...payload,
        updated_by: user.id,
      })
      .eq("id", initial?.id ?? "");

    setLoading(false);

    if (error) {
      toast.error(
        error.message.includes("duplicate")
          ? "IMEI or serial already exists."
          : error.message,
      );
      return;
    }

    await supabase.from("activity_logs").insert({
      action_type: "updated",
      product_id: initial?.id ?? null,
      user_id: user.id,
      description: `Updated ${payload.product_name}`,
    });

    emitInventoryUpdated();
    toast.success("Product updated successfully.");
    navigate(getProductDetailsPath(initial?.id ?? ""));
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Basic information</h2>
          <p className="text-sm text-muted-foreground">
            Keep every handset and accessory clearly identifiable for QR lookup.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Product name *</Label>
            <Input
              value={form.product_name}
              onChange={(e) => updateField("product_name", e.target.value)}
              required
            />
          </div>
          <div>
            <Label>Brand</Label>
            <Input
              value={form.brand}
              onChange={(e) => updateField("brand", e.target.value)}
              placeholder="Apple, Samsung, Generic"
            />
          </div>
          <div>
            <Label>Model</Label>
            <Input
              value={form.model}
              onChange={(e) => updateField("model", e.target.value)}
              placeholder="15 Pro Max"
            />
          </div>
          <div>
            <Label>Category</Label>
            <Input
              list="category-options"
              value={form.category}
              onChange={(e) => updateField("category", e.target.value)}
              placeholder="Phone"
            />
            <datalist id="category-options">
              {categoryOptions.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>
          <div>
            <Label>IMEI / Serial</Label>
            <Input
              value={form.imei_or_serial}
              onChange={(e) => updateField("imei_or_serial", e.target.value)}
              className="font-mono"
              placeholder="QERA-IP15PM-001"
            />
          </div>
          <div>
            <Label>Condition</Label>
            <Select
              value={form.condition}
              onValueChange={(value) => updateField("condition", value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {conditionOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Storage</Label>
            <Input
              value={form.storage}
              onChange={(e) => updateField("storage", e.target.value)}
              placeholder="128GB"
            />
          </div>
          <div>
            <Label>Color</Label>
            <Input
              value={form.color}
              onChange={(e) => updateField("color", e.target.value)}
              placeholder="Natural Titanium"
            />
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Pricing and stock</h2>
          <p className="text-sm text-muted-foreground">
            Selling data powers dashboard profit and sales history automatically.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <Label>Purchase price</Label>
            <Input
              type="number"
              step="0.01"
              value={form.purchase_price}
              onChange={(e) => updateField("purchase_price", e.target.value)}
            />
          </div>
          <div>
            <Label>Selling price</Label>
            <Input
              type="number"
              step="0.01"
              value={form.selling_price}
              onChange={(e) => updateField("selling_price", e.target.value)}
            />
          </div>
          <div>
            <Label>Status</Label>
            <Select
              value={form.status}
              onValueChange={(value) => updateField("status", value)}
              disabled={statusLocked}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {selectableStatuses.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-3">
            <Label>Supplier</Label>
            <Input
              value={form.supplier}
              onChange={(e) => updateField("supplier", e.target.value)}
              placeholder="QeraMobiShop Supplier"
            />
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Image and notes</h2>
          <p className="text-sm text-muted-foreground">
            Upload a product photo if you want faster visual identification.
          </p>
        </div>

        <div>
          <Label>Product image</Label>
          <div className="mt-2 flex items-center gap-3">
            {(file || form.product_image_url) && (
              <div className="relative">
                <img
                  src={file ? URL.createObjectURL(file) : form.product_image_url}
                  alt=""
                  className="h-20 w-20 rounded-md object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    updateField("product_image_url", "");
                  }}
                  className="absolute -right-2 -top-2 rounded-full bg-destructive p-0.5 text-destructive-foreground"
                  aria-label="Remove image"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm hover:bg-muted">
              <Upload className="h-4 w-4" />
              Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        <div>
          <Label>Notes</Label>
          <Textarea
            value={form.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            rows={4}
          />
        </div>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {mode === "create" ? "Save and generate QR" : "Save changes"}
        </Button>
      </div>
    </form>
  );
};
