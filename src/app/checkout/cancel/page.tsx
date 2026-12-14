'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { XCircle, ArrowLeft, ShoppingBag } from 'lucide-react';

function CheckoutCancelContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('orderNumber');

  return (
    <div className="w-full max-w-lg rounded-2xl border border-[#262a36] bg-[#1a1d26] p-8 text-center space-y-5">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
        <XCircle className="h-8 w-8" />
      </div>

      <div>
        {orderNumber && (
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#f59e0b]">
            Order {orderNumber}
          </p>
        )}
        <h1 className="mt-2 text-2xl font-black text-white">
          Payment Not Completed
        </h1>
        <p className="mt-2 text-sm text-[#9ca3af]">
          Your payment was cancelled or declined. Your order remains{' '}
          <strong className="text-white">Unpaid</strong>, no stock was deducted,
          and your shopping cart items are still saved.
        </p>
      </div>

      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
        <Link
          href="/checkout"
          className="inline-flex items-center justify-center space-x-2 rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Checkout</span>
        </Link>
        <Link
          href="/products"
          className="inline-flex items-center justify-center space-x-2 rounded-xl border border-[#374151] px-5 py-2.5 text-sm font-semibold text-[#f3f4f6] transition hover:bg-[#262a36]"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>Browse Catalog</span>
        </Link>
      </div>
    </div>
  );
}

export default function CheckoutCancelPage() {
  return (
    <main className="flex min-h-[calc(100vh-100px)] items-center justify-center bg-[#0f1117] px-4 py-12 text-[#f3f4f6]">
      <Suspense fallback={<div className="text-[#9ca3af]">Loading...</div>}>
        <CheckoutCancelContent />
      </Suspense>
    </main>
  );
}
