import {
  STOCK_MOVEMENT_KINDS,
  STOCK_MOVEMENT_LABELS,
  type StockItemDto,
  type StockMovementDto,
  type StockMovementKind,
} from '@sanmoove/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  OptionPicker,
  Pagination,
  Table,
  TextField,
  type TableColumn,
} from '@sanmoove/ui-kit';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { formatDateTime, pluralize } from '../../../shared/lib/format.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import {
  useDiscardInventoryChange,
  useInventorySync,
  useRegisterStock,
  useRetryInventorySync,
  useStock,
  useStockMovements,
} from '../admin-api.ts';

const LOW_STOCK = 3;

const KIND_HELP: Record<StockMovementKind, string> = {
  restock: 'Peças que chegaram do fornecedor ou da costura. A quantidade é somada ao estoque.',
  store_sale: 'Vendas na maquininha ou no balcão. A quantidade sai do estoque do site.',
  loss: 'Peças com defeito, usadas em troca ou extraviadas. A quantidade sai do estoque.',
  count: 'Você contou as peças na prateleira. O estoque passa a ser o número informado.',
};
const SUBMIT_LABEL: Record<StockMovementKind, string> = {
  restock: 'Registrar entrada',
  store_sale: 'Registrar venda',
  loss: 'Registrar perda',
  count: 'Salvar contagem',
};
const QUANTITY_HEADER: Record<StockMovementKind, string> = {
  restock: 'Chegaram',
  store_sale: 'Vendidas',
  loss: 'Perdidas',
  count: 'Contadas',
};

interface Line {
  item: StockItemDto;
  quantity: number;
}

const resultingStock = (kind: StockMovementKind, { item, quantity }: Line) => {
  if (kind === 'restock') return item.stock + quantity;
  if (kind === 'count') return quantity;
  return item.stock - quantity;
};

/** Venda ou perda maior que o saldo: o servidor recusaria, então a tela avisa antes. */
const removesTooMuch = (kind: StockMovementKind, line: Line | undefined) =>
  (kind === 'store_sale' || kind === 'loss') &&
  line !== undefined &&
  line.quantity > line.item.stock;

const describe = ({
  productName,
  size,
  color,
}: Pick<StockItemDto, 'productName' | 'size' | 'color'>) => `${productName} · ${size} · ${color}`;

const firstOfEachProduct = (items: StockItemDto[]) =>
  new Set(
    items
      .filter((item, index) => items[index - 1]?.productId !== item.productId)
      .map(({ variantId }) => variantId),
  );

function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <Badge tone="danger">Esgotado</Badge>;
  if (stock <= LOW_STOCK) return <Badge tone="warning">{stock}</Badge>;
  return <>{stock}</>;
}

export function StockPage() {
  const [kind, setKind] = useState<StockMovementKind>('restock');
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [lines, setLines] = useState<ReadonlyMap<string, Line>>(new Map());
  const [done, setDone] = useState<string | null>(null);

  function setQuantity(item: StockItemDto, value: string) {
    setDone(null);
    setLines((current) => {
      const next = new Map(current);
      const quantity = Number.parseInt(value, 10);
      if (value === '' || Number.isNaN(quantity) || quantity < 0) next.delete(item.variantId);
      else next.set(item.variantId, { item, quantity: Math.min(quantity, 99_999) });
      return next;
    });
  }

  /** O nome da peça aparece só na primeira variação; as seguintes ficam agrupadas embaixo dela. */
  const columns = (firstOfProduct: ReadonlySet<string>): TableColumn<StockItemDto>[] => [
    {
      header: 'Peça',
      cell: (item) =>
        firstOfProduct.has(item.variantId) && (
          <span className={styles.stockProduct}>
            {item.imageUrl ? (
              <img src={item.imageUrl} alt="" className={styles.thumb} />
            ) : (
              <span className={styles.thumb} />
            )}
            <span>
              <Link to={`/admin/pecas/${item.productId}`}>{item.productName}</Link>
              {!item.productActive && (
                <>
                  {' '}
                  <Badge>Oculta</Badge>
                </>
              )}
            </span>
          </span>
        ),
    },
    {
      header: 'Variação',
      cell: ({ size, color, colorHex }) => (
        <span className={styles.colorCell}>
          <strong>{size}</strong>
          <span className={styles.swatch} style={{ background: colorHex }} />
          {color}
        </span>
      ),
    },
    { header: 'SKU', cell: ({ sku }) => <code className={styles.note}>{sku}</code> },
    { header: 'Em estoque', align: 'end', cell: ({ stock }) => <StockBadge stock={stock} /> },
    {
      header: QUANTITY_HEADER[kind],
      align: 'end',
      cell: (item) => (
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={99_999}
          step={1}
          className={styles.quantityInput}
          aria-label={`${QUANTITY_HEADER[kind]}: ${describe(item)}`}
          aria-invalid={removesTooMuch(kind, lines.get(item.variantId)) || undefined}
          value={lines.get(item.variantId)?.quantity ?? ''}
          onChange={(event) => setQuantity(item, event.target.value)}
        />
      ),
    },
  ];

  return (
    <div className={styles.stack}>
      <header className={styles.header}>
        <h1>Estoque</h1>
      </header>
      <p className={styles.note}>
        Use esta tela para o que acontece fora do site. As vendas do site já baixam o estoque
        sozinhas.
      </p>
      <InventorySyncStatus />

      <OptionPicker
        legend="O que você quer registrar?"
        options={STOCK_MOVEMENT_KINDS.map((value) => ({
          value,
          label: STOCK_MOVEMENT_LABELS[value],
        }))}
        value={kind}
        onChange={(value) => {
          setKind(value as StockMovementKind);
          setDone(null);
        }}
      />
      <p className={styles.note}>{KIND_HELP[kind]}</p>
      {done && <Alert tone="success">{done}</Alert>}

      <div className={styles.stockFilters}>
        <TextField
          label="Buscar por nome ou SKU"
          type="search"
          value={search}
          maxLength={80}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Checkbox
          label={`Só estoque baixo (até ${LOW_STOCK})`}
          checked={lowOnly}
          onChange={(event) => {
            setLowOnly(event.target.checked);
            setPage(1);
          }}
        />
      </div>

      <QueryView query={useStock(search, lowOnly, page)}>
        {({ items, total, pageSize }) =>
          items.length === 0 ? (
            <EmptyState
              title={
                search || lowOnly ? 'Nenhuma variação encontrada' : 'Cadastre uma peça primeiro'
              }
            />
          ) : (
            <>
              <div className={styles.stockTable}>
                <Table
                  caption="Variações em estoque"
                  columns={columns(firstOfEachProduct(items))}
                  rows={items}
                  rowKey={({ variantId }) => variantId}
                />
              </div>
              <Pagination page={page} pageCount={Math.ceil(total / pageSize)} onChange={setPage} />
            </>
          )
        }
      </QueryView>

      {lines.size > 0 && (
        <Batch
          kind={kind}
          lines={[...lines.values()]}
          onRemove={(item) => setQuantity(item, '')}
          onDone={(message) => {
            setLines(new Map());
            setDone(message);
          }}
        />
      )}

      <History />
    </div>
  );
}

/** Ligação com o caixa da loja física: o que falta enviar e o que ele recusou. */
function InventorySyncStatus() {
  const { data: sync } = useInventorySync();
  const retry = useRetryInventorySync();
  const discard = useDiscardInventoryChange();
  if (!sync?.enabled) return null;
  return (
    <>
      <Alert tone="info">
        O estoque está ligado ao caixa da loja física: vendas do balcão e do site baixam do mesmo
        saldo.{' '}
        {sync.lastPullAt
          ? `Última atualização: ${formatDateTime(sync.lastPullAt)}.`
          : 'Aguardando a primeira atualização.'}{' '}
        {sync.pendingCount > 0 &&
          `${pluralize(sync.pendingCount, 'mudança aguarda', 'mudanças aguardam')} envio.`}
      </Alert>
      {sync.rejectedProducts.length > 0 && (
        <Alert tone="danger">
          O caixa não aceitou o cadastro destas peças. Corrija aqui ou no caixa, e o envio é refeito
          sozinho:
          <ul className={styles.syncFailures}>
            {sync.rejectedProducts.map(({ name, reason }) => (
              <li key={name}>
                {name}: {reason}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {sync.failed.length > 0 && (
        <Alert tone="danger">
          O caixa recusou {pluralize(sync.failed.length, 'mudança', 'mudanças')}. Confira se o SKU
          existe lá com o mesmo código:
          <ul className={styles.syncFailures}>
            {sync.failed.map((entry) => (
              <li key={entry.id}>
                <code>{entry.sku}</code> {entry.change > 0 ? `+${entry.change}` : entry.change}:{' '}
                {entry.failedReason}{' '}
                <Button
                  size="sm"
                  variant="ghost"
                  loading={discard.isPending}
                  onClick={() => discard.mutate(entry.id)}
                >
                  Descartar
                </Button>
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="secondary"
            loading={retry.isPending}
            onClick={() => retry.mutate()}
          >
            Corrigi, tentar de novo
          </Button>
        </Alert>
      )}
    </>
  );
}

interface BatchProps {
  kind: StockMovementKind;
  lines: Line[];
  onRemove: (item: StockItemDto) => void;
  onDone: (message: string) => void;
}

function Batch({ kind, lines, onRemove, onDone }: BatchProps) {
  const register = useRegisterStock();
  const [note, setNote] = useState('');
  const shortage = (line: Line) => removesTooMuch(kind, line);
  const empty = (line: Line) => kind !== 'count' && line.quantity === 0;
  const blocked = lines.some((line) => shortage(line) || empty(line));
  const units = lines.reduce((total, { quantity }) => total + quantity, 0);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (blocked) return;
    register.mutate(
      {
        kind,
        note,
        items: lines.map(({ item, quantity }) => ({ variantId: item.variantId, quantity })),
      },
      {
        onSuccess: () => {
          setNote('');
          onDone(
            kind === 'count'
              ? `Contagem salva: ${pluralize(lines.length, 'variação', 'variações')}.`
              : `${STOCK_MOVEMENT_LABELS[kind]} registrada: ${pluralize(units, 'peça', 'peças')}.`,
          );
        },
      },
    );
  }

  return (
    <Card className={styles.batchCard}>
      <form className={styles.batchForm} onSubmit={submit} noValidate>
        <h2 className={styles.batchTitle}>
          {STOCK_MOVEMENT_LABELS[kind]}: {pluralize(lines.length, 'variação', 'variações')}
        </h2>
        <ul className={styles.batch}>
          {lines.map((line) => {
            const after = resultingStock(kind, line);
            return (
              <li key={line.item.variantId}>
                <span>
                  {describe(line.item)}
                  {shortage(line) && (
                    <span className={styles.error}> Há só {line.item.stock} em estoque.</span>
                  )}
                  {empty(line) && <span className={styles.error}> Informe ao menos 1.</span>}
                </span>
                <span className={styles.batchNumbers}>
                  {line.item.stock} → <strong>{Math.max(after, 0)}</strong>
                </span>
                <Button size="sm" variant="ghost" onClick={() => onRemove(line.item)}>
                  Tirar
                </Button>
              </li>
            );
          })}
        </ul>
        {register.error && <Alert tone="danger">{register.error.message}</Alert>}
        <div className={styles.batchFooter}>
          <TextField
            label="Observação (opcional)"
            placeholder="Nota do fornecedor, nome da cliente, motivo da perda…"
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button type="submit" loading={register.isPending} disabled={blocked}>
            {SUBMIT_LABEL[kind]}
          </Button>
        </div>
      </form>
    </Card>
  );
}

const signed = (change: number) => (change > 0 ? `+${change}` : String(change));

const HISTORY_COLUMNS: TableColumn<StockMovementDto>[] = [
  { header: 'Quando', cell: ({ createdAt }) => formatDateTime(createdAt) },
  {
    header: 'Peça',
    cell: (movement) => (
      <>
        {describe(movement)}
        <br />
        <code className={styles.note}>{movement.sku}</code>
      </>
    ),
  },
  { header: 'Movimento', cell: ({ kind }) => STOCK_MOVEMENT_LABELS[kind] },
  {
    header: 'Mudança',
    align: 'end',
    cell: ({ change }) => (
      <strong className={change < 0 ? styles.negative : undefined}>{signed(change)}</strong>
    ),
  },
  { header: 'Ficou', align: 'end', cell: ({ stockAfter }) => stockAfter },
  { header: 'Por', cell: ({ author }) => author },
  { header: 'Observação', cell: ({ note }) => note || '—' },
];

function History() {
  const [page, setPage] = useState(1);
  return (
    <section className={styles.stack}>
      <h2>Histórico de ajustes</h2>
      <QueryView query={useStockMovements(page)}>
        {({ items, total, pageSize }) =>
          items.length === 0 ? (
            <EmptyState title="Nenhum ajuste registrado ainda" />
          ) : (
            <>
              <Table
                caption="Histórico de ajustes de estoque"
                columns={HISTORY_COLUMNS}
                rows={items}
                rowKey={({ id }) => id}
              />
              <Pagination page={page} pageCount={Math.ceil(total / pageSize)} onChange={setPage} />
            </>
          )
        }
      </QueryView>
    </section>
  );
}
