UPDATE public.shop_settings
SET
  shop_name = 'QeraMobiShop',
  label_text = COALESCE(label_text, 'Scan to manage product')
WHERE id = 1;

ALTER TABLE public.shop_settings
  ALTER COLUMN shop_name SET DEFAULT 'QeraMobiShop';

CREATE UNIQUE INDEX IF NOT EXISTS sales_product_id_unique
  ON public.sales (product_id);

DROP POLICY IF EXISTS "Authed update products" ON public.products;
CREATE POLICY "Authed update products" ON public.products
  FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (
      status <> 'Archived'
      OR public.has_role(auth.uid(), 'admin')
    )
  );
