'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/auth-provider';
import { useCart } from '@/components/cart/cart-provider';
import { formatPrice, isFreeShipping } from '@/lib/catalog';
import {
  calculateShippingCents,
  DELIVERY_METHODS,
  type DeliveryMethodId,
  type ShippingAddressDTO,
} from '@/lib/shipping';
import { ShippingAddressSchema } from '@/lib/schemas';
import {
  MapPin,
  Truck,
  ClipboardList,
  CreditCard,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  ShoppingBag,
  Keyboard,
  Lock,
  Tag,
  X,
} from 'lucide-react';

const EMPTY_ADDRESS: ShippingAddressDTO = {
  fullName: '',
  phone: '',
  street: '',
  city: '',
  postalCode: '',
  country: '',
};

const STEPS = [
  { id: 1, label: 'Address', icon: MapPin },
  { id: 2, label: 'Delivery', icon: Truck },
  { id: 3, label: 'Summary', icon: ClipboardList },
  { id: 4, label: 'Payment', icon: CreditCard },
] as const;

export default function CheckoutPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { items, subtotalCents, isLoading: isCartLoading } = useCart();
  const router = useRouter();

  const [step, setStep] = useState<number>(1);
  const [address, setAddress] = useState<ShippingAddressDTO>(EMPTY_ADDRESS);
  const [saveAsDefault, setSaveAsDefault] = useState<boolean>(true);
  const [addressLoaded, setAddressLoaded] = useState<boolean>(false);
  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethodId>('standard');
  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    label: string;
    discountAmountCents: number;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.push('/login?redirect=/checkout');
    }
  }, [isAuthLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated || addressLoaded) return;

    let ignore = false;
    fetch('/api/account/address', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (ignore) return;
        if (data?.shippingAddress) {
          setAddress(data.shippingAddress);
        } else if (user?.name) {
          setAddress((prev) => ({ ...prev, fullName: user.name || '' }));
        }
        setAddressLoaded(true);
      })
      .catch(() => {
        if (!ignore) setAddressLoaded(true);
      });

    return () => {
      ignore = true;
    };
  }, [isAuthenticated, addressLoaded, user?.name]);

  if (isAuthLoading || isCartLoading || !isAuthenticated) {
    return (
      <main className="flex min-h-[calc(100vh-100px)] items-center justify-center bg-[#0f1117] text-[#9ca3af]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[#f59e0b] border-t-transparent" />
          <p>Preparing secure checkout...</p>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="flex min-h-[calc(100vh-100px)] items-center justify-center bg-[#0f1117] px-4 py-12 text-[#f3f4f6]">
        <div className="w-full max-w-md rounded-2xl border border-[#262a36] bg-[#1a1d26] p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f59e0b]/20 bg-[#f59e0b]/10 text-[#f59e0b]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-black text-white">Your cart is empty</h1>
          <p className="mt-2 text-sm text-[#9ca3af]">
            Add custom keyboards, switches, or accessories before checking out.
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex items-center space-x-2 rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
          >
            <span>Browse Catalog</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    );
  }

  const discountCents = appliedPromo?.discountAmountCents ?? 0;
  const shippingCents = calculateShippingCents(subtotalCents, deliveryMethod);
  const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);
  const freeStandardEligible = isFreeShipping(subtotalCents);
  const selectedDelivery = DELIVERY_METHODS[deliveryMethod];

  const handleApplyPromo = async () => {
    const trimmed = promoInput.trim();
    if (!trimmed) {
      setPromoError('Please enter a promo code');
      return;
    }

    setPromoError(null);
    setIsApplyingPromo(true);

    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        setPromoError(data.error || 'Invalid promo code');
        return;
      }

      setAppliedPromo({
        code: data.discount.code,
        label: data.discount.label,
        discountAmountCents: data.discount.discountAmountCents,
      });
      setPromoInput(data.discount.code);
    } catch {
      setPromoError('Network error while validating promo code');
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
  };

  const handleAddressChange = (
    field: keyof ShippingAddressDTO,
    value: string
  ) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
    setError(null);
  };

  const handleNextFromAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = ShippingAddressSchema.safeParse(address);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your address');
      return;
    }

    setAddress(parsed.data);

    if (saveAsDefault) {
      await fetch('/api/account/address', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      }).catch(() => undefined);
    }

    setStep(2);
  };

  const handleStartStripePayment = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shippingAddress: address,
          deliveryMethod,
          ...(appliedPromo ? { promoCode: appliedPromo.code } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not start Stripe checkout');
        setIsSubmitting(false);
        return;
      }

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
      } else {
        setError('Stripe checkout URL missing from server response');
        setIsSubmitting(false);
      }
    } catch {
      setError('Network error while connecting to checkout');
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-100px)] bg-[#0f1117] px-4 py-8 text-[#f3f4f6] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-[#9ca3af]">
            Complete your order in four quick steps via Stripe Test Mode.
          </p>
        </div>

        {/* Stepper */}
        <nav aria-label="Checkout steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const isCompleted = step > item.id;
            const isCurrent = step === item.id;
            const canClick = item.id < step;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && setStep(item.id)}
                className={`flex items-center space-x-2.5 rounded-xl border px-3.5 py-3 text-left transition ${
                  isCurrent
                    ? 'border-[#f59e0b] bg-[#f59e0b]/10 text-white'
                    : isCompleted
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400'
                      : 'border-[#262a36] bg-[#1a1d26] text-[#6b7280]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isCurrent
                      ? 'bg-[#f59e0b] text-black'
                      : isCompleted
                        ? 'bg-emerald-500 text-black'
                        : 'bg-[#0f1117] text-[#6b7280]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                    Step {item.id}
                  </div>
                  <div className="truncate text-xs font-bold">{item.label}</div>
                </div>
              </button>
            );
          })}
        </nav>

        {error && (
          <div className="flex items-center space-x-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left: Step Panel */}
          <div className="lg:col-span-2">
            {step === 1 && (
              <form
                onSubmit={handleNextFromAddress}
                className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 space-y-5"
              >
                <div className="flex items-center space-x-2.5">
                  <MapPin className="h-5 w-5 text-[#f59e0b]" />
                  <h2 className="text-lg font-bold text-white">
                    1. Delivery Address
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={address.fullName}
                      onChange={(e) =>
                        handleAddressChange('fullName', e.target.value)
                      }
                      placeholder="Alex Gamer"
                      className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={address.phone}
                      onChange={(e) =>
                        handleAddressChange('phone', e.target.value)
                      }
                      placeholder="+40 721 000 000"
                      className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      Street Address
                    </label>
                    <input
                      type="text"
                      required
                      value={address.street}
                      onChange={(e) =>
                        handleAddressChange('street', e.target.value)
                      }
                      placeholder="Str. Exemplu nr. 42, Bl. A1"
                      className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={address.city}
                      onChange={(e) =>
                        handleAddressChange('city', e.target.value)
                      }
                      placeholder="Bucharest"
                      className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      required
                      value={address.postalCode}
                      onChange={(e) =>
                        handleAddressChange('postalCode', e.target.value)
                      }
                      placeholder="010101"
                      className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      Country
                    </label>
                    <input
                      type="text"
                      required
                      value={address.country}
                      onChange={(e) =>
                        handleAddressChange('country', e.target.value)
                      }
                      placeholder="Romania"
                      className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                    />
                  </div>
                </div>

                <label className="flex items-center space-x-2.5 text-xs text-[#d1d5db] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => setSaveAsDefault(e.target.checked)}
                    className="h-4 w-4 rounded border-[#374151] bg-[#0f1117] accent-[#f59e0b]"
                  />
                  <span>Save this as my default delivery address</span>
                </label>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center space-x-2 rounded-xl bg-[#f59e0b] px-6 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
                  >
                    <span>Continue to Delivery Method</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}

            {step === 2 && (
              <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 space-y-5">
                <div className="flex items-center space-x-2.5">
                  <Truck className="h-5 w-5 text-[#f59e0b]" />
                  <h2 className="text-lg font-bold text-white">
                    2. Choose Delivery Method
                  </h2>
                </div>

                <div className="space-y-3">
                  {(['standard', 'express'] as DeliveryMethodId[]).map(
                    (methodId) => {
                      const option = DELIVERY_METHODS[methodId];
                      const priceCents = calculateShippingCents(
                        subtotalCents,
                        methodId
                      );
                      const isSelected = deliveryMethod === methodId;

                      return (
                        <button
                          key={methodId}
                          type="button"
                          onClick={() => setDeliveryMethod(methodId)}
                          className={`flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition ${
                            isSelected
                              ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                              : 'border-[#262a36] bg-[#0f1117] hover:border-[#374151]'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-bold text-white">
                              {option.label}
                            </div>
                            <div className="mt-1 text-xs text-[#9ca3af]">
                              {option.description}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            {priceCents === 0 ? (
                              <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-400">
                                FREE
                              </span>
                            ) : (
                              <span className="text-sm font-black text-[#f59e0b]">
                                {formatPrice(priceCents)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center space-x-2 rounded-xl border border-[#374151] px-4 py-2.5 text-sm font-semibold text-[#f3f4f6] transition hover:bg-[#262a36]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center space-x-2 rounded-xl bg-[#f59e0b] px-6 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
                  >
                    <span>Review Order Summary</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 space-y-6">
                <div className="flex items-center space-x-2.5">
                  <ClipboardList className="h-5 w-5 text-[#f59e0b]" />
                  <h2 className="text-lg font-bold text-white">
                    3. Order Summary
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#262a36] bg-[#0f1117] p-4 space-y-1 text-xs">
                    <div className="font-bold uppercase tracking-wider text-[#f59e0b]">
                      Shipping To
                    </div>
                    <p className="pt-1 text-sm font-bold text-white">
                      {address.fullName}
                    </p>
                    <p className="text-[#d1d5db]">{address.street}</p>
                    <p className="text-[#d1d5db]">
                      {address.city}, {address.postalCode}
                    </p>
                    <p className="text-[#d1d5db]">{address.country}</p>
                    <p className="text-[#9ca3af]">{address.phone}</p>
                  </div>

                  <div className="rounded-xl border border-[#262a36] bg-[#0f1117] p-4 space-y-1 text-xs">
                    <div className="font-bold uppercase tracking-wider text-[#f59e0b]">
                      Delivery Method
                    </div>
                    <p className="pt-1 text-sm font-bold text-white">
                      {selectedDelivery.label}
                    </p>
                    <p className="text-[#9ca3af]">
                      {selectedDelivery.description}
                    </p>
                    <p className="pt-2 font-semibold text-white">
                      Cost:{' '}
                      <span className="text-[#f59e0b]">
                        {shippingCents === 0 ? 'FREE' : formatPrice(shippingCents)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
                    Items ({items.length})
                  </div>
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#262a36] bg-[#0f1117] p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#1a1d26]">
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#374151]">
                              <Keyboard className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#9ca3af]">
                            {item.quantity} × {formatPrice(item.price)}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-[#f59e0b]">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-[#262a36] bg-[#0f1117] p-4 space-y-3">
                  <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
                    <Tag className="h-3.5 w-3.5 text-[#f59e0b]" />
                    <span>Discount Code (Optional)</span>
                  </div>

                  {appliedPromo ? (
                    <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                      <div>
                        <span className="font-bold text-emerald-300">
                          {appliedPromo.label}
                        </span>
                        <span className="ml-2 font-semibold text-emerald-400">
                          (-{formatPrice(appliedPromo.discountAmountCents)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="inline-flex items-center space-x-1 text-xs font-semibold text-[#9ca3af] hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          setPromoError(null);
                        }}
                        placeholder="Try AZERTY10 or BUILD15"
                        className="flex-1 rounded-lg border border-[#374151] bg-[#1a1d26] px-3.5 py-2 text-sm font-mono uppercase text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
                      />
                      <button
                        type="button"
                        disabled={isApplyingPromo}
                        onClick={handleApplyPromo}
                        className="rounded-lg border border-[#f59e0b] bg-[#f59e0b]/10 px-4 py-2 text-xs font-bold text-[#f59e0b] transition hover:bg-[#f59e0b] hover:text-black disabled:opacity-50"
                      >
                        {isApplyingPromo ? 'Checking...' : 'Apply Code'}
                      </button>
                    </div>
                  )}

                  {promoError && (
                    <p className="text-xs text-red-400">{promoError}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center space-x-2 rounded-xl border border-[#374151] px-4 py-2.5 text-sm font-semibold text-[#f3f4f6] transition hover:bg-[#262a36]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center space-x-2 rounded-xl bg-[#f59e0b] px-6 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
                  >
                    <span>Continue to Payment</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 space-y-6">
                <div className="flex items-center space-x-2.5">
                  <CreditCard className="h-5 w-5 text-[#f59e0b]" />
                  <h2 className="text-lg font-bold text-white">
                    4. Payment (Stripe Sandbox)
                  </h2>
                </div>

                <div className="rounded-xl border border-[#262a36] bg-[#0f1117] p-5 space-y-3">
                  <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                    <Lock className="h-4 w-4 text-emerald-400" />
                    <span>Hosted Stripe Checkout (Test Mode)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#9ca3af]">
                    Clicking below creates a pending order and redirects you to
                    Stripe&apos;s hosted test payment page. Your order is marked
                    as <strong className="text-white">Paid</strong> and inventory
                    is reserved only when Stripe confirms the payment webhook.
                  </p>
                  <div className="rounded-lg border border-[#262a36] bg-[#1a1d26] p-3 text-xs text-[#d1d5db]">
                    Test card: <code className="text-[#f59e0b]">4242 4242 4242 4242</code> (any future expiry &amp; CVC)
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setStep(3)}
                    className="inline-flex items-center justify-center space-x-2 rounded-xl border border-[#374151] px-4 py-3 text-sm font-semibold text-[#f3f4f6] transition hover:bg-[#262a36] disabled:opacity-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleStartStripePayment}
                    className="inline-flex items-center justify-center space-x-2 rounded-xl bg-[#f59e0b] px-6 py-3 text-sm font-bold text-black transition hover:bg-[#d97706] disabled:opacity-50"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>
                      {isSubmitting
                        ? 'Redirecting to Stripe...'
                        : `Pay ${formatPrice(totalCents)} with Stripe`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Persistent Totals Sidebar */}
          <aside className="h-fit rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 space-y-4">
            <h3 className="text-base font-black text-white">Order Totals</h3>

            <div className="space-y-2 border-b border-[#262a36] pb-4 text-sm">
              <div className="flex justify-between text-[#9ca3af]">
                <span>Subtotal ({items.length} line{items.length === 1 ? '' : 's'})</span>
                <span className="font-semibold text-white">
                  {formatPrice(subtotalCents)}
                </span>
              </div>
              {appliedPromo && (
                <div className="flex justify-between text-emerald-400">
                  <span>Promo ({appliedPromo.code})</span>
                  <span className="font-semibold">
                    -{formatPrice(discountCents)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#9ca3af]">
                <span>{selectedDelivery.label.split(' (')[0]}</span>
                <span
                  className={
                    shippingCents === 0
                      ? 'font-semibold text-emerald-400'
                      : 'font-semibold text-white'
                  }
                >
                  {shippingCents === 0 ? 'FREE' : formatPrice(shippingCents)}
                </span>
              </div>
              {freeStandardEligible && deliveryMethod === 'standard' && (
                <p className="text-xs text-emerald-400">
                  Free shipping applied (order over €100).
                </p>
              )}
            </div>

            <div className="flex items-center justify-between text-lg font-black text-white">
              <span>Total</span>
              <span className="text-[#f59e0b]">{formatPrice(totalCents)}</span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
