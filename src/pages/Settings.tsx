import { useEffect, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { useSettings } from "@/contexts/SettingsContext";
import { APP_SUBTITLE, DEFAULT_LABEL_TEXT, SHOP_NAME } from "@/lib/inventory";

const Settings = () => {
  const { isAdmin } = useAuth();
  const { settings, refresh } = useSettings();
  const [form, setForm] = useState(settings);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const save = async () => {
    setLoading(true);
    let logoUrl = form.shop_logo_url;

    if (file) {
      const path = `logo-${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage
        .from("product-images")
        .upload(path, file, { upsert: true });
      if (!error) {
        logoUrl = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      }
    }

    const { error } = await supabase
      .from("shop_settings")
      .update({
        shop_name: form.shop_name || SHOP_NAME,
        shop_logo_url: logoUrl,
        currency: form.currency,
        label_text: form.label_text || DEFAULT_LABEL_TEXT,
      })
      .eq("id", 1);

    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("QeraMobiShop settings saved.");
    await refresh();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Settings</h1>
        <p className="text-muted-foreground">{APP_SUBTITLE}</p>
      </div>

      <Card className="space-y-4 p-5">
        {!isAdmin && (
          <p className="rounded-lg bg-warning/10 p-3 text-sm text-warning">
            View only. Admin role is required to edit QeraMobiShop settings.
          </p>
        )}

        <div>
          <Label>Shop name</Label>
          <Input
            value={form.shop_name}
            onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
            disabled={!isAdmin}
          />
        </div>

        <div>
          <Label>Shop logo</Label>
          <div className="mt-2 flex items-center gap-3">
            {(file || form.shop_logo_url) && (
              <img
                src={file ? URL.createObjectURL(file) : form.shop_logo_url!}
                alt=""
                className="h-16 w-16 rounded-md object-cover"
              />
            )}
            <label className="flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm hover:bg-muted">
              <Upload className="h-4 w-4" />
              Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={!isAdmin}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        <div>
          <Label>Currency</Label>
          <Select
            value={form.currency}
            onValueChange={(value) => setForm({ ...form, currency: value })}
            disabled={!isAdmin}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[
                "USD",
                "EUR",
                "GBP",
                "CHF",
                "ALL",
                "MKD",
                "RSD",
                "AED",
                "CAD",
              ].map((currency) => (
                <SelectItem key={currency} value={currency}>
                  {currency}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Default QR label text</Label>
          <Input
            value={form.label_text ?? ""}
            onChange={(e) => setForm({ ...form, label_text: e.target.value })}
            disabled={!isAdmin}
          />
        </div>

        <Button onClick={save} disabled={!isAdmin || loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save settings
        </Button>
      </Card>
    </div>
  );
};

export default Settings;
