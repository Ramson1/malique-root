"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MapPin,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api/client";

// Branch data — will be fetched from API
const MOCK_BRANCHES = [
  {
    id: "1",
    name: "Igboh Etche",
    address: "Plot 3, Okoche New Layout, Edegelem, Igboh Etche, Etche LGA",
  },
  {
    id: "2",
    name: "Elelenwo",
    address: "Off Odani Road, Elelenwo, Port Harcourt",
  },
];

type OrderProduct = {
  id: string;
  name: string;
  category: "refill" | "new_cylinder" | "accessories";
  sizes: { kg: number; price: number; label?: string }[];
};

const MOCK_PRODUCTS: OrderProduct[] = [
  {
    id: "1",
    name: "LPG Cylinder Refill",
    category: "refill",
    sizes: [
      { kg: 3, price: 5000 },
      { kg: 5, price: 8000 },
      { kg: 6, price: 9600 },
      { kg: 12.5, price: 20000 },
      { kg: 25, price: 40000 },
      { kg: 50, price: 80000 },
    ],
  },
  {
    id: "2",
    name: "New LPG Cylinder",
    category: "new_cylinder",
    sizes: [
      { kg: 3, price: 15000 },
      { kg: 5, price: 22000 },
      { kg: 6, price: 25000 },
      { kg: 12.5, price: 40000 },
      { kg: 25, price: 65000 },
      { kg: 50, price: 110000 },
    ],
  },
  {
    id: "3",
    name: "Gas Accessories",
    category: "accessories",
    sizes: [
      { kg: 1, label: "Hoses", price: 3500 },
      { kg: 2, label: "Regulators", price: 4500 },
      { kg: 3, label: "Clips", price: 1000 },
      { kg: 4, label: "Racks", price: 12000 },
    ],
  },
];

// Maps ?product= keys from the website product cards to catalog ids
const PRODUCT_KEY_TO_ID: Record<string, string> = {
  refill: "1",
  new: "2",
  accessories: "3",
};

interface CartItem {
  productId: string;
  productName: string;
  sizeKg: number;
  label?: string;
  quantity: number;
  unitPrice: number;
  isRefill: boolean;
}

const STEPS = ["Select Branch", "Choose Products", "Delivery Details", "Payment", "Confirm"] as const;

function OrderWizard() {
  const [step, setStep] = useState(0);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryPhone, setDeliveryPhone] = useState("");
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"online" | "pod">("pod");
  const [loading, setLoading] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const deepLinkHandled = useRef(false);

  // Deep links from the website product cards: /order?product=refill&kg=12.5
  useEffect(() => {
    if (deepLinkHandled.current) return;
    const productKey = searchParams.get("product");
    if (!productKey) return;
    deepLinkHandled.current = true;

    const product = MOCK_PRODUCTS.find(
      (p) => p.id === PRODUCT_KEY_TO_ID[productKey]
    );
    if (!product) return;

    const kgParam = searchParams.get("kg");
    const itemParam = searchParams.get("item");
    const size = kgParam
      ? product.sizes.find((s) => String(s.kg) === kgParam)
      : itemParam
      ? product.sizes.find(
          (s) => s.label?.toLowerCase() === itemParam.toLowerCase()
        )
      : undefined;

    if (size) {
      addToCart(product, size.kg, size.price, size.label);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function addToCart(
    product: OrderProduct,
    sizeKg: number,
    price: number,
    label?: string
  ) {
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === product.id && item.sizeKg === sizeKg
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id && item.sizeKg === sizeKg
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          sizeKg,
          label,
          quantity: 1,
          unitPrice: price,
          isRefill: product.category === "refill",
        },
      ];
    });
  }

  function updateQuantity(productId: string, sizeKg: number, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.sizeKg === sizeKg
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(productId: string, sizeKg: number) {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.sizeKg === sizeKg))
    );
  }

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const deliveryFee = selectedBranch ? 1000 : 0;
  const total = subtotal + deliveryFee;

  async function placeOrder() {
    setLoading(true);
    try {
      if (!user) {
        window.location.href = "/login?redirect=/order";
        return;
      }

      const orderData = {
        branchId: selectedBranch,
        items: cart.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          sizeKg: item.sizeKg,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          isRefill: item.isRefill,
        })),
        deliveryAddress,
        deliveryPhone,
        paymentMethod,
        subtotal,
        deliveryFee,
        total,
      };

      await api.post('/orders', orderData);
      setOrderPlaced(true);
    } catch {
      // Handle error
    } finally {
      setLoading(false);
    }
  }

  if (orderPlaced) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
            <Check className="w-8 h-8 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-navy-900 mb-3">Order Placed!</h1>
          <p className="text-slate-600 mb-8">
            Your order has been received and is being processed. You&apos;ll receive
            a notification when it&apos;s confirmed.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/dashboard/orders"
              className="inline-flex items-center justify-center h-11 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors"
            >
              Track Your Order
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center h-11 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="Malique Oil and Gas logo" className="w-8 h-8 rounded-full" />
            <span className="text-base font-bold text-navy-900">Malique</span>
          </Link>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <ShoppingCart className="w-4 h-4" />
            <span>{cart.reduce((sum, item) => sum + item.quantity, 0)} items</span>
          </div>
        </div>
      </header>

      {/* Progress Steps */}
      <div className="bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-2 shrink-0">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    i < step
                      ? "bg-green-500 text-white"
                      : i === step
                      ? "bg-amber-600 text-white"
                      : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span
                  className={`text-xs font-medium hidden sm:inline ${
                    i <= step ? "text-navy-900" : "text-slate-400"
                  }`}
                >
                  {s}
                </span>
                {i < STEPS.length - 1 && (
                  <div
                    className={`w-8 h-0.5 ${i < step ? "bg-green-500" : "bg-slate-200"}`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Step 0: Select Branch */}
        {step === 0 && (
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-2">Select Your Branch</h2>
            <p className="text-sm text-slate-500 mb-6">
              Choose the branch closest to your delivery address.
            </p>
            <div className="grid gap-3">
              {MOCK_BRANCHES.map((branch) => (
                <button
                  key={branch.id}
                  onClick={() => {
                    setSelectedBranch(branch.id);
                    setStep(1);
                  }}
                  className={`flex items-center gap-4 p-4 rounded-xl border text-left transition-all ${
                    selectedBranch === branch.id
                      ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg bg-navy-900 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-navy-900">{branch.name}</div>
                    <div className="text-sm text-slate-500">{branch.address}</div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Choose Products */}
        {step === 1 && (
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-2">Choose Products</h2>
            <p className="text-sm text-slate-500 mb-6">
              Select the products and cylinder sizes you need.
            </p>

            {MOCK_PRODUCTS.map((product) => (
              <div key={product.id} className="mb-8">
                <h3 className="text-lg font-semibold text-navy-900 mb-4">{product.name}</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {product.sizes.map((size) => {
                    const inCart = cart.find(
                      (c) => c.productId === product.id && c.sizeKg === size.kg
                    );
                    return (
                      <div
                        key={size.kg}
                        className="rounded-xl border border-slate-200 bg-white p-4"
                      >
                        <div className="text-center mb-3">
                          <div className="text-lg font-bold text-navy-900">
                            {size.label ?? `${size.kg} kg`}
                          </div>
                          <div className="text-sm font-semibold text-amber-600">
                            ₦{size.price.toLocaleString()}
                          </div>
                        </div>
                        {inCart ? (
                          <div className="flex items-center justify-between gap-2">
                            <button
                              onClick={() =>
                                updateQuantity(product.id, size.kg, -1)
                              }
                              className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-sm font-bold text-navy-900 w-6 text-center">
                              {inCart.quantity}
                            </span>
                            <button
                              onClick={() =>
                                updateQuantity(product.id, size.kg, 1)
                              }
                              className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center hover:bg-amber-700 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => addToCart(product, size.kg, size.price)}
                            className="w-full h-8 rounded-lg bg-slate-100 text-sm font-medium text-navy-900 hover:bg-amber-600 hover:text-white transition-colors"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Cart Summary */}
            {cart.length > 0 && (
              <div className="sticky bottom-4 mt-6 p-4 rounded-xl bg-navy-900 text-white shadow-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-slate-300">
                    {cart.reduce((sum, item) => sum + item.quantity, 0)} items
                  </span>
                  <span className="text-lg font-bold">
                    ₦{subtotal.toLocaleString()}
                  </span>
                </div>
                <button
                  onClick={() => setStep(2)}
                  className="w-full h-10 rounded-lg bg-amber-600 text-sm font-semibold hover:bg-amber-700 transition-colors flex items-center justify-center gap-2"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex justify-between mt-6">
              <button
                onClick={() => setStep(0)}
                className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Delivery Details */}
        {step === 2 && (
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-2">Delivery Details</h2>
            <p className="text-sm text-slate-500 mb-6">
              Where should we deliver your gas?
            </p>

            <div className="space-y-4 max-w-lg">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Delivery Address
                </label>
                <textarea
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Enter your full delivery address"
                  rows={3}
                  required
                  className="flex w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value)}
                  placeholder="0801 234 5678"
                  required
                  className="flex h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex justify-between mt-8">
              <button
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                onClick={() => setStep(3)}
                disabled={!deliveryAddress || !deliveryPhone}
                className="inline-flex items-center gap-1 h-10 px-6 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Payment */}
        {step === 3 && (
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-2">Payment Method</h2>
            <p className="text-sm text-slate-500 mb-6">
              How would you like to pay?
            </p>

            <div className="space-y-3 max-w-lg">
              <button
                onClick={() => setPaymentMethod("pod")}
                className={`flex items-center gap-4 p-4 rounded-xl border text-left transition-all w-full ${
                  paymentMethod === "pod"
                    ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center shrink-0">
                  <span className="text-lg">💵</span>
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-navy-900">Pay on Delivery</div>
                  <div className="text-xs text-slate-500">
                    Cash, POS, or Bank Transfer when rider arrives
                  </div>
                </div>
              </button>

              <button
                onClick={() => setPaymentMethod("online")}
                className={`flex items-center gap-4 p-4 rounded-xl border text-left transition-all w-full ${
                  paymentMethod === "online"
                    ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                  <span className="text-lg">💳</span>
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-navy-900">Pay Online</div>
                  <div className="text-xs text-slate-500">
                    Card, Bank Transfer, or USSD via Paystack
                  </div>
                </div>
              </button>
            </div>

            {/* Order Summary */}
            <div className="mt-8 p-4 rounded-xl border border-slate-200 bg-white max-w-lg">
              <h3 className="text-sm font-semibold text-navy-900 mb-3">Order Summary</h3>
              <div className="space-y-2 mb-3">
                {cart.map((item) => (
                  <div key={`${item.productId}-${item.sizeKg}`} className="flex justify-between text-sm">
                    <span className="text-slate-600">
                      {item.productName} ({item.label ?? `${item.sizeKg}kg`}) x{item.quantity}
                    </span>
                    <span className="font-medium text-navy-900">
                      ₦{(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-100 pt-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="text-navy-900">₦{subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Delivery Fee</span>
                  <span className="text-navy-900">₦{deliveryFee.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-100">
                  <span className="text-navy-900">Total</span>
                  <span className="text-amber-600">₦{total.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between mt-8">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1 h-10 px-6 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors"
              >
                Review Order
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Confirm */}
        {step === 4 && (
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-2">Review & Confirm</h2>
            <p className="text-sm text-slate-500 mb-6">
              Please review your order before placing it.
            </p>

            <div className="space-y-4 max-w-lg">
              {/* Branch */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white">
                <div className="text-xs font-medium text-slate-500 uppercase mb-1">Branch</div>
                <div className="text-sm font-semibold text-navy-900">
                  {MOCK_BRANCHES.find((b) => b.id === selectedBranch)?.name}
                </div>
              </div>

              {/* Items */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white">
                <div className="text-xs font-medium text-slate-500 uppercase mb-3">Items</div>
                <div className="space-y-2">
                  {cart.map((item) => (
                    <div key={`${item.productId}-${item.sizeKg}`} className="flex justify-between text-sm">
                      <span className="text-slate-700">
                        {item.productName} — {item.label ?? `${item.sizeKg}kg`}{" "}
                        x{item.quantity}
                      </span>
                      <span className="font-medium">₦{(item.unitPrice * item.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white">
                <div className="text-xs font-medium text-slate-500 uppercase mb-1">Deliver To</div>
                <div className="text-sm font-semibold text-navy-900">{deliveryAddress}</div>
                <div className="text-sm text-slate-500">{deliveryPhone}</div>
              </div>

              {/* Payment */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white">
                <div className="text-xs font-medium text-slate-500 uppercase mb-1">Payment</div>
                <div className="text-sm font-semibold text-navy-900">
                  {paymentMethod === "pod" ? "Pay on Delivery" : "Online Payment"}
                </div>
              </div>

              {/* Total */}
              <div className="p-4 rounded-xl bg-navy-900 text-white">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span className="text-amber-500">₦{total.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between mt-8">
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                onClick={placeOrder}
                disabled={loading}
                className="inline-flex items-center gap-2 h-12 px-8 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-amber-600/25"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Placing Order...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Place Order
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
        </div>
      }
    >
      <OrderWizard />
    </Suspense>
  );
}
