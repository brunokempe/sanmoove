import { LINE_LABELS, type ProductDto } from '@sanmoove/contracts';
import {
  Badge,
  Button,
  buttonClassName,
  Card,
  OptionPicker,
  Price,
  QuantityStepper,
} from '@sanmoove/ui-kit';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { pluralize } from '../../shared/lib/format.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { useProductShipping } from '../cart/cart-api.ts';
import { addLine, MAX_PER_ITEM } from '../cart/cart-model.ts';
import { cartStore } from '../cart/cart-store.ts';
import { ShippingEstimate } from '../cart/ShippingEstimate.tsx';
import { installmentOptions } from '../store/installments.ts';
import { useStore } from '../store/store-api.ts';
import { whatsappUrl } from '../store/whatsapp.ts';
import { useProduct } from './catalog-api.ts';
import { ProductImage } from './ProductImage.tsx';
import styles from './ProductPage.module.css';
import { colorOptions, findVariant, initialSelection, sizeOptions } from './variant-selection.ts';

export function ProductPage() {
  const { slug = '' } = useParams();
  const query = useProduct(slug);
  usePageTitle(query.data?.name);
  return (
    <QueryView query={query}>
      {(product) => <ProductDetails key={product.id} product={product} />}
    </QueryView>
  );
}

function ProductDetails({ product }: { product: ProductDto }) {
  const [line] = product.lines;
  return (
    <>
      <nav aria-label="Você está em" className={styles.breadcrumb}>
        <Link to="/">Início</Link> ›{' '}
        {line && <Link to={`/linha/${line}`}>{LINE_LABELS[line]}</Link>}
      </nav>
      <div className={styles.product}>
        <Gallery product={product} />
        <div className={styles.description}>
          <h2>Sobre a peça</h2>
          <p>{product.description}</p>
        </div>
        <BuyBox product={product} />
      </div>
    </>
  );
}

function Gallery({ product }: { product: ProductDto }) {
  const [current, setCurrent] = useState(0);
  return (
    <div className={styles.gallery}>
      <ProductImage product={product} index={current} eager />
      {product.images.length > 1 && (
        <div className={styles.thumbnails}>
          {product.images.map(({ url }, index) => (
            <button
              key={url}
              type="button"
              aria-label={`Ver foto ${index + 1}`}
              aria-pressed={index === current}
              onClick={() => setCurrent(index)}
            >
              <ProductImage product={product} index={index} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BuyBox({ product }: { product: ProductDto }) {
  const navigate = useNavigate();
  const { data: store } = useStore();
  const [selection, setSelection] = useState(() => initialSelection(product.variants));
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<'choose-size' | 'added' | null>(null);

  const variant = findVariant(product.variants, selection);
  const isSoldOut = product.variants.every(({ stock }) => stock === 0);
  // Até saber o modo da loja, vale o mais restrito: nada de carrinho nem cálculo de frete.
  const salesOpen = store?.salesOpen === true;
  const shipping = useProductShipping(salesOpen ? (variant?.id ?? null) : null, quantity);
  const installments = salesOpen && store && installmentOptions(product.priceCents, store).at(-1);

  function choose(changes: Partial<typeof selection>) {
    const next = { ...selection, ...changes };
    setSelection(findVariant(product.variants, next) ? next : { ...next, size: null });
    setQuantity(1);
    setFeedback(null);
  }

  function addToCart(): boolean {
    if (!variant) {
      setFeedback('choose-size');
      return false;
    }
    cartStore.set((cart) => addLine(cart, variant.id, quantity));
    setFeedback('added');
    return true;
  }

  return (
    <Card className={styles.buyBox}>
      <h1>{product.name}</h1>
      <div>
        <Price size="lg" cents={product.priceCents} compareAtCents={product.compareAtPriceCents} />
        {installments && <p className={styles.installments}>em até {installments.label}</p>}
      </div>
      <OptionPicker
        legend={`Cor: ${selection.color}`}
        options={colorOptions(product.variants)}
        value={selection.color}
        onChange={(color) => choose({ color })}
      />
      <OptionPicker
        legend={selection.size ? `Tamanho: ${selection.size}` : 'Escolha o tamanho'}
        options={sizeOptions(product.variants, selection.color)}
        value={selection.size}
        onChange={(size) => choose({ size })}
      />
      {!salesOpen && (
        <ShowcaseActions
          product={product}
          whatsapp={store?.whatsapp ?? ''}
          size={variant ? selection.size : null}
          color={selection.color}
          isSoldOut={isSoldOut}
        />
      )}
      {salesOpen && variant && (
        <div className={styles.quantity}>
          <QuantityStepper
            label="Quantidade"
            value={quantity}
            max={Math.min(variant.stock, MAX_PER_ITEM)}
            onChange={setQuantity}
          />
          <span>{pluralize(variant.stock, 'disponível', 'disponíveis')}</span>
        </div>
      )}
      {!salesOpen ? null : isSoldOut ? (
        <Badge tone="warning">Esgotado no momento</Badge>
      ) : (
        <div className={styles.actions}>
          <Button fullWidth onClick={() => addToCart() && navigate('/carrinho')}>
            Comprar agora
          </Button>
          <Button fullWidth variant="secondary" onClick={addToCart}>
            Adicionar ao carrinho
          </Button>
        </div>
      )}
      <p role="status" className={styles.feedback} hidden={!feedback}>
        {feedback === 'choose-size' && 'Escolha um tamanho para continuar.'}
        {feedback === 'added' && (
          <>
            Peça adicionada. <Link to="/carrinho">Ver carrinho</Link>
          </>
        )}
      </p>
      {salesOpen && (
        <ShippingEstimate
          options={shipping.data?.shippingOptions ?? []}
          error={shipping.data?.shippingError ?? shipping.error?.message ?? null}
          isLoading={shipping.isFetching}
          hint={variant ? null : 'Escolha o tamanho para ver o frete.'}
        />
      )}
    </Card>
  );
}

interface ShowcaseActionsProps {
  product: ProductDto;
  whatsapp: string;
  size: string | null;
  color: string | null;
  isSoldOut: boolean;
}

/** Loja em modo vitrine: a escolha de cor e tamanho vira uma mensagem pronta no WhatsApp. */
function ShowcaseActions({ product, whatsapp, size, color, isSoldOut }: ShowcaseActionsProps) {
  const choice = [size && `tamanho ${size}`, color && `cor ${color}`].filter(Boolean).join(', ');
  const message = `Olá! Tenho interesse na peça ${product.name}${choice ? ` (${choice})` : ''}: ${window.location.origin}/produto/${product.slug}`;
  return (
    <div className={styles.actions}>
      {isSoldOut && <Badge tone="warning">Esgotado no momento</Badge>}
      {whatsapp && (
        <a
          className={buttonClassName({ fullWidth: true })}
          href={whatsappUrl(whatsapp, message)}
          target="_blank"
          rel="noreferrer"
        >
          {isSoldOut ? 'Perguntar pelo WhatsApp' : 'Comprar pelo WhatsApp'}
        </a>
      )}
      <p className={styles.feedback}>As compras pelo site começam em breve.</p>
    </div>
  );
}
