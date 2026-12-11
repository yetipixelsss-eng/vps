'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { PublicProduct, RfqBasketItem } from '@/types/vps';

interface RfqBasketState {
  items: RfqBasketItem[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addProduct: (product: PublicProduct, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  updateTargetPrice: (productId: string, price?: number) => void;
  removeProduct: (productId: string) => void;
  clearBasket: () => void;
}

const BASKET_KEY = 'vps_rfq_basket_v1';
const RfqBasketContext = createContext<RfqBasketState | null>(null);

export function RfqBasketProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<RfqBasketItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(BASKET_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {
      localStorage.removeItem(BASKET_KEY);
    }
  }, []);

  const persist = (next: RfqBasketItem[]) => {
    setItems(next);
    localStorage.setItem(BASKET_KEY, JSON.stringify(next));
  };

  const addProduct = (product: PublicProduct, quantity?: number) => {
    const qty = quantity ?? product.moq ?? 50;
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      persist(
        items.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + qty } : i,
        ),
      );
    } else {
      persist([
        ...items,
        {
          productId: product.id,
          vpsSku: product.vps_sku,
          name: product.name,
          material: product.material,
          moq: product.moq,
          imageUrl: product.images?.[0]?.image_url ?? null,
          quantity: qty,
        },
      ]);
    }
    setDrawerOpen(true);
  };

  const updateQuantity = (productId: string, quantity: number) => {
    const safeQty = Math.max(1, quantity);
    persist(
      items.map((i) => (i.productId === productId ? { ...i, quantity: safeQty } : i)),
    );
  };

  const updateTargetPrice = (productId: string, price?: number) => {
    persist(
      items.map((i) =>
        i.productId === productId ? { ...i, targetPrice: price } : i,
      ),
    );
  };

  const removeProduct = (productId: string) => {
    persist(items.filter((i) => i.productId !== productId));
  };

  const clearBasket = () => {
    persist([]);
  };

  return (
    <RfqBasketContext.Provider
      value={{
        items,
        drawerOpen,
        setDrawerOpen,
        addProduct,
        updateQuantity,
        updateTargetPrice,
        removeProduct,
        clearBasket,
      }}
    >
      {children}
    </RfqBasketContext.Provider>
  );
}

export function useRfqBasket(): RfqBasketState {
  const ctx = useContext(RfqBasketContext);
  if (!ctx) throw new Error('useRfqBasket must be used inside RfqBasketProvider');
  return ctx;
}
