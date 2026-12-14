'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/auth-provider';
import { useCart } from '@/components/cart/cart-provider';
import {
  User,
  Shield,
  LogOut,
  Search,
  ShoppingBag,
  Menu,
  X,
  Package,
} from 'lucide-react';

const NAV_LINKS = [
  { href: '/products', label: 'Catalog' },
  { href: '/category/keyboards', label: 'Keyboards' },
  { href: '/category/cases', label: 'Cases' },
  { href: '/category/keycaps', label: 'Keycaps' },
  { href: '/category/switches', label: 'Switches' },
  { href: '/category/accessories', label: 'Accessories' },
] as const;

export function Navbar() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { itemCount, openDrawer } = useCart();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const router = useRouter();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileMenuOpen(false);
    if (trimmed) {
      router.push(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/products');
    }
  };

  return (
    <header className="border-b border-[#262a36] bg-[#0f1117] text-[#f3f4f6]">
      {/* Promo Banner */}
      <div className="bg-[#f59e0b] px-3 py-1.5 text-center text-[11px] font-semibold text-black sm:px-4 sm:text-xs">
        Free tracked shipping in EU for all orders over €100!
      </div>

      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 sm:gap-6 min-w-0">
          {/* Mobile Menu Toggle (360px - 1023px) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#374151] bg-[#1a1d26] p-1.5 text-[#f3f4f6] transition hover:border-[#f59e0b] hover:text-white lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center space-x-1.5 text-base font-black tracking-wider text-white sm:space-x-2 sm:text-xl"
          >
            <span className="rounded bg-[#f59e0b] px-1.5 py-0.5 text-xs font-bold text-black sm:px-2 sm:text-sm">
              AZERTY
            </span>
            <span>STUDIO</span>
          </Link>

          <div className="hidden space-x-5 lg:flex text-sm font-medium text-[#9ca3af]">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Desktop/Tablet Search Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden sm:flex flex-1 max-w-xs items-center"
        >
          <div className="relative w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6b7280]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search keyboards, switches..."
              aria-label="Search catalog"
              className="w-full rounded-lg border border-[#374151] bg-[#1a1d26] py-1.5 pl-9 pr-3 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
            />
          </div>
        </form>

        <div className="flex shrink-0 items-center gap-2 text-sm sm:gap-3">
          <Link
            href="/products"
            className="sm:hidden rounded-lg border border-[#374151] bg-[#1a1d26] p-1.5 text-[#9ca3af] transition hover:border-[#f59e0b] hover:text-white"
            aria-label="Search catalog"
          >
            <Search className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open shopping cart"
            className="relative inline-flex items-center space-x-1.5 rounded-lg border border-[#374151] bg-[#1a1d26] px-2.5 py-1.5 text-xs font-semibold text-[#f3f4f6] transition hover:border-[#f59e0b] hover:text-white sm:px-3"
          >
            <ShoppingBag className="h-4 w-4 text-[#f59e0b]" />
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#f59e0b] px-1.5 py-0.5 text-[11px] font-bold text-black">
              {itemCount}
            </span>
          </button>

          {!isLoading && (
            <div className="hidden sm:flex items-center space-x-3">
              {isAuthenticated && user ? (
                <>
                  {user.role === 'ADMIN' && (
                    <Link
                      href="/admin"
                      className="inline-flex items-center space-x-1 rounded bg-[#d97706]/20 px-2.5 py-1 text-xs font-medium text-[#f59e0b] hover:bg-[#d97706]/30 transition"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>Admin</span>
                    </Link>
                  )}
                  <Link
                    href="/account"
                    className="inline-flex items-center space-x-1.5 rounded-md px-3 py-1.5 font-medium text-[#f3f4f6] hover:bg-[#1a1d26] transition"
                  >
                    <User className="h-4 w-4 text-[#f59e0b]" />
                    <span className="max-w-[120px] truncate">
                      {user.name || user.email.split('@')[0]}
                    </span>
                  </Link>
                  <button
                    onClick={() => logout()}
                    className="inline-flex items-center space-x-1 rounded-md px-2.5 py-1.5 text-xs text-[#9ca3af] hover:text-white hover:bg-[#1a1d26] transition"
                    title="Logout"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden md:inline">Logout</span>
                  </button>
                </>
              ) : (
                <div className="flex items-center space-x-2">
                  <Link
                    href="/login"
                    className="rounded-md px-3 py-1.5 font-medium text-[#f3f4f6] hover:bg-[#1a1d26] transition"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-md bg-[#f59e0b] px-3.5 py-1.5 font-semibold text-black hover:bg-[#d97706] transition"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#262a36] bg-[#141720] px-4 py-4 space-y-4 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="sm:hidden">
            <div className="relative w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6b7280]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search keyboards, switches..."
                aria-label="Mobile search catalog"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] py-2 pl-9 pr-3 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none"
              />
            </div>
          </form>

          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg border border-[#262a36] bg-[#1a1d26] px-3 py-2 text-sm font-medium text-[#f3f4f6] transition hover:border-[#f59e0b] hover:text-[#f59e0b]"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {!isLoading && (
            <div className="border-t border-[#262a36] pt-3 sm:hidden">
              {isAuthenticated && user ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1 text-xs text-[#9ca3af]">
                    <span className="truncate font-medium text-white">
                      {user.name || user.email}
                    </span>
                    <span className="rounded-full bg-[#f59e0b]/15 px-2 py-0.5 text-[10px] font-bold text-[#f59e0b]">
                      {user.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/account"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#374151] bg-[#1a1d26] px-3 py-2 text-xs font-semibold text-white"
                    >
                      <User className="h-3.5 w-3.5 text-[#f59e0b]" />
                      <span>My Account</span>
                    </Link>
                    <Link
                      href="/account/orders"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#374151] bg-[#1a1d26] px-3 py-2 text-xs font-semibold text-white"
                    >
                      <Package className="h-3.5 w-3.5 text-[#f59e0b]" />
                      <span>Orders</span>
                    </Link>
                  </div>

                  {user.role === 'ADMIN' && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-3 py-2 text-xs font-bold text-[#f59e0b]"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>Admin Panel</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void logout();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-[#374151] bg-[#1a1d26] px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-[#f59e0b] px-3 py-2 text-center text-sm font-bold text-black"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
