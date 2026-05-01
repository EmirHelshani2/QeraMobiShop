import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";
import { APP_NAME, DEFAULT_LABEL_TEXT, SHOP_NAME } from "@/lib/inventory";

export interface ShopSettings {
  shop_name: string;
  shop_logo_url: string | null;
  currency: string;
  label_text: string | null;
}

interface Ctx {
  settings: ShopSettings;
  refresh: () => Promise<void>;
}

const defaults: ShopSettings = {
  shop_name: SHOP_NAME,
  shop_logo_url: null,
  currency: "USD",
  label_text: DEFAULT_LABEL_TEXT,
};

const SettingsContext = createContext<Ctx>({
  settings: defaults,
  refresh: async () => {},
});

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<ShopSettings>(defaults);
  const { user } = useAuth();

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("shop_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (data) {
      setSettings({
        shop_name: data.shop_name,
        shop_logo_url: data.shop_logo_url,
        currency: data.currency,
        label_text: data.label_text,
      });
    }
  }, []);

  useEffect(() => {
    if (user) {
      void refresh();
    }
  }, [user, refresh]);

  useEffect(() => {
    document.title = APP_NAME;
  }, [settings.shop_name]);

  return (
    <SettingsContext.Provider value={{ settings, refresh }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
