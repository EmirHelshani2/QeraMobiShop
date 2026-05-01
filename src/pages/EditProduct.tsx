import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ProductForm } from "@/components/products/ProductForm";
import type { ProductRow } from "@/lib/inventory";

const EditProduct = () => {
  const { id } = useParams();
  const [product, setProduct] = useState<ProductRow | null>(null);

  useEffect(() => {
    if (!id) return;

    void supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setProduct(data));
  }, [id]);

  if (!product) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Edit Product</h1>
        <p className="text-muted-foreground">{product.product_name}</p>
      </div>
      <ProductForm mode="edit" initial={product} />
    </div>
  );
};

export default EditProduct;
