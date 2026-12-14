import { z } from 'zod';

export const ShippingAddressSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name is too long'),
  phone: z
    .string()
    .trim()
    .min(5, 'Phone number must be at least 5 characters')
    .max(30, 'Phone number is too long'),
  street: z
    .string()
    .trim()
    .min(3, 'Street address must be at least 3 characters')
    .max(200, 'Street address is too long'),
  city: z
    .string()
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(100, 'City name is too long'),
  postalCode: z
    .string()
    .trim()
    .min(2, 'Postal code must be at least 2 characters')
    .max(20, 'Postal code is too long'),
  country: z
    .string()
    .trim()
    .min(2, 'Country must be at least 2 characters')
    .max(100, 'Country name is too long'),
});

export const DeliveryMethodSchema = z.enum(['standard', 'express']);

export const AddCartItemSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required').max(100),
  quantity: z
    .number({ error: 'Quantity must be a whole number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity cannot exceed 99 per request'),
});

export const UpdateCartItemSchema = z.object({
  quantity: z
    .number({ error: 'Quantity must be a whole number' })
    .int('Quantity must be a whole number')
    .min(0, 'Quantity cannot be negative')
    .max(99, 'Quantity cannot exceed 99'),
});

export const CheckoutRequestSchema = z.object({
  shippingAddress: ShippingAddressSchema,
  deliveryMethod: DeliveryMethodSchema,
  promoCode: z
    .string()
    .trim()
    .max(40, 'Promo code is too long')
    .optional(),
});

export const ValidatePromoSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Please enter a promo code')
    .max(40, 'Promo code is too long'),
});

export const AdminDiscountCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'Code must be at least 2 characters')
      .max(40, 'Code is too long'),
    discountType: z.enum(['percent', 'fixed']),
    value: z
      .number({ error: 'Discount value must be a whole number' })
      .int('Discount value must be a whole number')
      .min(1, 'Discount value must be greater than 0'),
    maxUses: z
      .number({ error: 'Max uses must be a whole number' })
      .int('Max uses must be a whole number')
      .min(1, 'Max uses must be at least 1')
      .max(100000),
    expiresAt: z.string().trim().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === 'percent' && data.value > 90) {
      ctx.addIssue({
        code: 'custom',
        message: 'Percentage discount cannot exceed 90%',
        path: ['value'],
      });
    }
  });

export const AdminDiscountToggleSchema = z.object({
  isActive: z.boolean(),
});

export function formatZodError(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  return firstIssue?.message || 'Invalid request payload';
}
