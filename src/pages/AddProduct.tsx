import { ProductForm } from "@/components/products/ProductForm";

const AddProduct = () => (
  <div className="mx-auto max-w-3xl space-y-5">
    <div>
      <h1 className="text-2xl font-bold md:text-3xl">Add Product</h1>
      <p className="text-muted-foreground">
        Every new QeraMobiShop product gets a stable QR value and printable label.
      </p>
    </div>
    <ProductForm mode="create" />
  </div>
);

export default AddProduct;
