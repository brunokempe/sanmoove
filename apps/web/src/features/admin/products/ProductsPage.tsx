import { LINE_LABELS, type ProductDto } from '@sanmoove/contracts';
import {
  Badge,
  buttonClassName,
  EmptyState,
  formatMoney,
  Pagination,
  Table,
  TextField,
  type TableColumn,
} from '@sanmoove/ui-kit';
import { useState } from 'react';
import { Link } from 'react-router';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useAdminProducts } from '../admin-api.ts';

const totalStock = ({ variants }: ProductDto) =>
  variants.reduce((total, { stock }) => total + stock, 0);

const COLUMNS: TableColumn<ProductDto>[] = [
  { header: 'Peça', cell: ({ id, name }) => <Link to={`/admin/pecas/${id}`}>{name}</Link> },
  { header: 'Linhas', cell: ({ lines }) => lines.map((line) => LINE_LABELS[line]).join(', ') },
  { header: 'Preço', align: 'end', cell: ({ priceCents }) => formatMoney(priceCents) },
  { header: 'Estoque', align: 'end', cell: totalStock },
  {
    header: 'Situação',
    cell: ({ active }) => (active ? <Badge tone="success">À venda</Badge> : <Badge>Oculta</Badge>),
  },
];

export function ProductsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  return (
    <div className={styles.stack}>
      <header className={styles.header}>
        <h1>Peças</h1>
        <Link to="/admin/pecas/nova" className={buttonClassName()}>
          Cadastrar peça
        </Link>
      </header>
      <TextField
        label="Buscar peça"
        type="search"
        value={search}
        maxLength={80}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
      />
      <QueryView query={useAdminProducts(search, page)}>
        {({ items, total, pageSize }) =>
          items.length === 0 ? (
            <EmptyState
              title={search ? 'Nenhuma peça com esse nome' : 'Cadastre sua primeira peça'}
            />
          ) : (
            <>
              <Table
                caption="Peças cadastradas"
                columns={COLUMNS}
                rows={items}
                rowKey={({ id }) => id}
              />
              <Pagination page={page} pageCount={Math.ceil(total / pageSize)} onChange={setPage} />
            </>
          )
        }
      </QueryView>
    </div>
  );
}
