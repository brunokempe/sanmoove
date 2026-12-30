import type { StoreSettingsDto } from '@sanmoove/contracts';
import { formatMoney } from '@sanmoove/ui-kit';

type InstallmentRules = Pick<StoreSettingsDto, 'maxInstallments' | 'minInstallmentCents'>;

/** Só para exibição: a API confere o parcelamento de novo ao receber o pedido. */
export function installmentOptions(
  totalCents: number,
  { maxInstallments, minInstallmentCents }: InstallmentRules,
) {
  const count = Math.min(
    maxInstallments,
    Math.max(1, Math.floor(totalCents / minInstallmentCents)),
  );
  return Array.from({ length: count }, (_, index) => {
    const installments = index + 1;
    const value = formatMoney(Math.round(totalCents / installments));
    return {
      installments,
      label: installments === 1 ? `1x de ${value}` : `${installments}x de ${value} sem juros`,
    };
  });
}
