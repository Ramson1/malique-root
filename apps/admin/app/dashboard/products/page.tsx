"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, PencilLine, Package } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard-layout";
import {
  Card,
  Badge,
  Button,
  Input,
  Textarea,
  Select,
  Modal,
  FilterBar,
  PageHeader,
  useToast,
  type FilterField,
  ExportMenu,
} from "@/components/ui";
import { api } from "@/lib/api/client";
import { useCan } from "@/lib/auth-context";

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  weight?: string;
  isActive: boolean;
  imageUrl?: string;
  createdAt: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  "cylinder-refill": "Cylinder Refill",
  "new-cylinder": "New Cylinder",
  accessory: "Accessory",
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(amount);
}

type FormState = {
  name: string;
  description: string;
  category: string;
  price: string;
  weight: string;
};

const emptyForm: FormState = {
  name: "",
  description: "",
  category: "cylinder-refill",
  price: "",
  weight: "",
};

export default function ProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Record<string, string>>({
    search: "",
    category: "",
  });
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  // Mirrors @Roles('super_admin','admin','branch_manager') on the product BFF writes.
  const canManage = useCan("super_admin", "admin", "branch_manager");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    async function fetchProducts() {
      try {
        const data = await api.get<{ products: Product[] }>("/admin/products");
        setProducts(data.products ?? []);
      } catch {
        toast.error("Could not load products. Please retry.");
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setFilter(key: string, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  const filterFields: FilterField[] = useMemo(
    () => [
      { key: "search", type: "search", placeholder: "Search products…" },
      {
        key: "category",
        type: "select",
        label: "All Categories",
        options: Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
          value,
          label,
        })),
      },
    ],
    [],
  );

  const filtered = products.filter((p) => {
    const q = filters.search.toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q);
    const matchesCategory = !filters.category || p.category === filters.category;
    return matchesSearch && matchesCategory;
  });

  function openAddModal() {
    setEditingProduct(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEditModal(product: Product) {
    setEditingProduct(product);
    setForm({
      name: product.name,
      description: product.description,
      category: product.category,
      price: String(product.price),
      weight: product.weight || "",
    });
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, price: Number(form.price) };
      if (editingProduct) {
        await api.patch(`/admin/products/${editingProduct.id}`, payload);
        setProducts((prev) =>
          prev.map((p) =>
            p.id === editingProduct.id ? { ...p, ...payload } : p,
          ),
        );
        toast.success("Product updated");
      } else {
        const created = await api.post<Product>("/admin/products", payload);
        setProducts((prev) => [...prev, created]);
        toast.success("Product created");
      }
      setShowModal(false);
    } catch {
      toast.error("Failed to save product. Please check the details.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout title="Products" subtitle="Manage your product catalog">
      <div className="space-y-6">
        <PageHeader
          title="Product Catalog"
          description="Every cylinder, refill and accessory available across your branches."
          icon={<Package className="w-5 h-5" />}
          actions={
            canManage ? (
              <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
                Add Product
              </Button>
            ) : undefined
          }
        />

        <FilterBar
          fields={filterFields}
          values={filters}
          onChange={setFilter}
          onReset={() => setFilters({ search: "", category: "" })}
          right={<ExportMenu kind="products" filters={{ search: filters.search, category: filters.category }} />}
        />

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="h-10 w-10 rounded-lg bg-slate-100" />
                <div className="mt-3 h-3.5 w-3/4 rounded bg-slate-100" />
                <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                <div className="mt-4 h-5 w-1/2 rounded bg-slate-100" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Package className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-navy-900">No products found</p>
            <p className="max-w-sm text-xs text-slate-500">
              Try adjusting your search, or add a new product to your catalog.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((product) => (
              <Card key={product.id} hover className="flex flex-col">
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-100">
                    <Package className="h-5 w-5" />
                  </div>
                  <Badge tone={product.isActive ? "green" : "slate"} dot>
                    {product.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <h3 className="mb-1 text-sm font-semibold text-navy-900">
                  {product.name}
                </h3>
                <p className="mb-3 line-clamp-2 text-xs text-slate-500">
                  {product.description}
                </p>
                <div className="mt-auto flex items-center justify-between">
                  <span className="text-lg font-bold text-navy-900">
                    {formatCurrency(product.price)}
                  </span>
                  {product.weight && (
                    <Badge tone="navy">{product.weight}</Badge>
                  )}
                </div>
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <Badge tone="slate">{CATEGORY_LABELS[product.category] ?? product.category}</Badge>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 w-full"
                      onClick={() => openEditModal(product)}
                      leftIcon={<PencilLine className="w-3.5 h-3.5" />}
                    >
                      Edit
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingProduct ? "Edit Product" : "Add New Product"}
        footer={
          <>
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={saving} disabled={saving}>
              {editingProduct ? "Update Product" : "Add Product"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Product Name"
            name="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Textarea
            label="Description"
            name="description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              name="category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Input
              label="Price (NGN)"
              name="price"
              type="number"
              min={0}
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              required
            />
          </div>
          <Input
            label="Weight (optional)"
            name="weight"
            value={form.weight}
            onChange={(e) => setForm({ ...form, weight: e.target.value })}
            placeholder="e.g. 12.5kg"
          />
        </form>
      </Modal>
    </DashboardLayout>
  );
}
