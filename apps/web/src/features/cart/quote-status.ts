import type { CartQuoteDto } from '@sanmoove/contracts';

type QuoteStock = Pick<CartQuoteDto, 'items' | 'unavailableVariantIds'>;

/** O carrinho só segue para o pagamento se todas as peças estão à venda e têm estoque. */
export const isPurchasable = ({ items, unavailableVariantIds }: QuoteStock) =>
  items.length > 0 &&
  unavailableVariantIds.length === 0 &&
  items.every(({ quantity, availableStock }) => quantity <= availableStock);
