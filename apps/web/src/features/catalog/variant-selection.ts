import type { VariantDto } from '@sanmoove/contracts';
import { compareSizes } from './size-order.ts';

const unique = <T>(values: T[]) => [...new Set(values)];

export interface VariantSelection {
  color: string;
  size: string | null;
}

/** Começa na primeira cor com estoque; o tamanho só vem marcado quando é único. */
export function initialSelection(variants: VariantDto[]): VariantSelection {
  const color = (variants.find(({ stock }) => stock > 0) ?? variants[0])?.color ?? '';
  const sizes = variants.filter((variant) => variant.color === color);
  return { color, size: sizes.length === 1 ? (sizes[0]?.size ?? null) : null };
}

export const colorOptions = (variants: VariantDto[]) =>
  unique(variants.map(({ color }) => color)).map((color) => ({
    value: color,
    label: color,
    swatch: variants.find((variant) => variant.color === color)?.colorHex ?? '',
  }));

export const sizeOptions = (variants: VariantDto[], color: string) =>
  unique(variants.map(({ size }) => size))
    .toSorted(compareSizes)
    .map((size) => ({
      value: size,
      label: size,
      disabled: !variants.some(
        (variant) => variant.color === color && variant.size === size && variant.stock > 0,
      ),
    }));

export const findVariant = (variants: VariantDto[], { color, size }: VariantSelection) =>
  variants.find(
    (variant) => variant.color === color && variant.size === size && variant.stock > 0,
  ) ?? null;
