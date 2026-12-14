'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import type { CartDTO, CartItemDTO } from '@/lib/cart';

export interface CartContextType {
  items: CartItemDTO[];
  itemCount: number;
  subtotalCents: number;
  freeShippingEligible: boolean;
  isLoading: boolean;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (
    productId: string,
    quantity?: number
  ) => Promise<{ success: boolean; error?: string }>;
  updateQuantity: (
    itemId: string,
    quantity: number
  ) => Promise<{ success: boolean; error?: string }>;
  removeItem: (itemId: string) => Promise<void>;
  refreshCart: () => Promise<void>;
}

const EMPTY_CART: CartDTO = {
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  freeShippingEligible: false,
};

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: isAuthLoading, refreshSession } = useAuth();
  const [cart, setCart] = useState<CartDTO>(EMPTY_CART);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch('/api/cart', { cache: 'no-store' });
      if (res.ok) {
        const data: CartDTO = await res.json();
        setCart(data);
      }
    } catch {
      // Keep current state on transient network failure
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    let ignore = false;

    fetch('/api/cart', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CartDTO | null) => {
        if (!ignore && data) {
          setCart(data);
        }
      })
      .catch(() => {
        // Keep current state on transient network failure
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isAuthLoading, user?.id]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addItem = useCallback(async (productId: string, quantity = 1) => {
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to add to cart' };
      }

      if (res.headers.get('x-session-expired') === '1') {
        void refreshSession();
      }

      setCart(data);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error while updating cart' };
    }
  }, [refreshSession]);

  const updateQuantity = useCallback(async (itemId: string, quantity: number) => {
    try {
      const res = await fetch(`/api/cart/${encodeURIComponent(itemId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity }),
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          error: data.error || 'Failed to update quantity',
        };
      }

      setCart(data);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error while updating cart' };
    }
  }, []);

  const removeItem = useCallback(async (itemId: string) => {
    try {
      const res = await fetch(`/api/cart/${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const data: CartDTO = await res.json();
        setCart(data);
      }
    } catch {
      // Ignore transient error
    }
  }, []);

  return (
    <CartContext.Provider
      value={{
        items: cart.items,
        itemCount: cart.itemCount,
        subtotalCents: cart.subtotalCents,
        freeShippingEligible: cart.freeShippingEligible,
        isLoading,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        addItem,
        updateQuantity,
        removeItem,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
