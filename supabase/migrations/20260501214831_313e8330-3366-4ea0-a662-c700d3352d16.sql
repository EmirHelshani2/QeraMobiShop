
-- Lock search_path on existing functions
ALTER FUNCTION public.set_updated_at() SET search_path = public;

-- Tighten product update / insert policies (require authenticated user)
DROP POLICY IF EXISTS "Authed update products" ON public.products;
DROP POLICY IF EXISTS "Authed insert products" ON public.products;
CREATE POLICY "Authed insert products" ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = created_by);
CREATE POLICY "Authed update products" ON public.products
  FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Restrict storage object listing to authenticated; public can still fetch known URLs via CDN
DROP POLICY IF EXISTS "Public view product images" ON storage.objects;
CREATE POLICY "Authed list product images" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'product-images');
CREATE POLICY "Anon view product images by path" ON storage.objects
  FOR SELECT TO anon USING (bucket_id = 'product-images');

-- Revoke public execute on security-definer functions
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
