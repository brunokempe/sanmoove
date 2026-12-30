import { z } from 'zod';
import { cents } from './primitives.ts';

export const couponInput = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,30}$/, 'Use de 3 a 30 letras ou números'),
    kind: z.enum(['percent', 'fixed']),
    /** Percentual (1 a 90) ou valor em centavos, conforme `kind`. */
    value: z.number().int().min(1, 'Informe o desconto'),
    minSubtotalCents: cents,
    usageLimit: z.number().int().min(1).nullable(),
    expiresAt: z.iso.datetime().nullable(),
    active: z.boolean(),
  })
  .refine((coupon) => coupon.kind === 'fixed' || coupon.value <= 90, {
    path: ['value'],
    message: 'O desconto percentual vai até 90%',
  });
export type CouponInput = z.infer<typeof couponInput>;
export interface CouponDto extends CouponInput {
  id: string;
  usedCount: number;
}
