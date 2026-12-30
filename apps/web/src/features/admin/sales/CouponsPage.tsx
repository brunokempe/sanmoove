import { couponInput, type CouponDto, type CouponInput } from '@sanmoove/contracts';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Dialog,
  EmptyState,
  formatMoney,
  MoneyField,
  SelectField,
  Table,
  TextField,
} from '@sanmoove/ui-kit';
import { useState, type FormEvent } from 'react';
import { useForm } from '../../../shared/lib/use-form.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useCoupons, useDeleteCoupon, useSaveCoupon } from '../admin-api.ts';
import { ConfirmButton } from '../../../shared/ui/ConfirmButton.tsx';

const NEW_COUPON: CouponInput = {
  code: '',
  kind: 'percent',
  value: 10,
  minSubtotalCents: 0,
  usageLimit: null,
  expiresAt: null,
  active: true,
};
const BRAZIL_OFFSET = '-03:00';
const toDateInput = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso))
    : '';
/** O cupom vale até o fim do dia escolhido, no horário de Brasília. */
const endOfDay = (date: string) =>
  date ? new Date(`${date}T23:59:59${BRAZIL_OFFSET}`).toISOString() : null;

const describeDiscount = ({ kind, value }: CouponDto) =>
  kind === 'percent' ? `${value}%` : formatMoney(value);

export function CouponsPage() {
  const [editing, setEditing] = useState<CouponDto | 'new' | null>(null);
  const close = () => setEditing(null);
  return (
    <div className={styles.stack}>
      <header className={styles.header}>
        <h1>Cupons</h1>
        <Button onClick={() => setEditing('new')}>Criar cupom</Button>
      </header>
      <QueryView query={useCoupons()}>
        {(coupons) =>
          coupons.length === 0 ? (
            <EmptyState title="Nenhum cupom criado" />
          ) : (
            <Table
              caption="Cupons"
              rows={coupons}
              rowKey={({ id }) => id}
              columns={[
                { header: 'Código', cell: ({ code }) => <strong>{code}</strong> },
                { header: 'Desconto', cell: describeDiscount },
                {
                  header: 'Compra mínima',
                  align: 'end',
                  cell: ({ minSubtotalCents }) => formatMoney(minSubtotalCents),
                },
                {
                  header: 'Usos',
                  align: 'end',
                  cell: ({ usedCount, usageLimit }) =>
                    `${usedCount}${usageLimit ? ` de ${usageLimit}` : ''}`,
                },
                {
                  header: 'Situação',
                  cell: ({ active }) =>
                    active ? <Badge tone="success">Ativo</Badge> : <Badge>Pausado</Badge>,
                },
                {
                  header: '',
                  align: 'end',
                  cell: (coupon) => (
                    <Button size="sm" variant="secondary" onClick={() => setEditing(coupon)}>
                      Editar
                    </Button>
                  ),
                },
              ]}
            />
          )
        }
      </QueryView>
      <Dialog
        open={editing !== null}
        title={editing === 'new' ? 'Criar cupom' : 'Editar cupom'}
        onClose={close}
      >
        {editing && <CouponForm {...(editing !== 'new' && { coupon: editing })} onDone={close} />}
      </Dialog>
    </div>
  );
}

function CouponForm({ coupon, onDone }: { coupon?: CouponDto; onDone: () => void }) {
  const save = useSaveCoupon();
  const remove = useDeleteCoupon();
  const { values, set, errors, message, validate, showError } = useForm(
    couponInput,
    coupon ?? NEW_COUPON,
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const data = validate();
    if (data) save.mutate({ id: coupon?.id, data }, { onSuccess: onDone, onError: showError });
  }

  return (
    <form className={styles.stack} onSubmit={submit} noValidate>
      <div className={styles.fields}>
        <TextField
          className={styles.full}
          label="Código"
          value={values.code}
          error={errors.code}
          onChange={(event) => set({ code: event.target.value.toUpperCase() })}
        />
        <SelectField
          label="Tipo"
          value={values.kind}
          onChange={(event) => set({ kind: event.target.value as CouponInput['kind'], value: 0 })}
        >
          <option value="percent">Percentual</option>
          <option value="fixed">Valor em reais</option>
        </SelectField>
        {values.kind === 'percent' ? (
          <TextField
            label="Desconto (%)"
            type="number"
            min={1}
            max={90}
            value={values.value || ''}
            error={errors.value}
            onChange={(event) => set({ value: Number(event.target.value) })}
          />
        ) : (
          <MoneyField
            label="Desconto"
            valueCents={values.value}
            error={errors.value}
            onValueChange={(value) => set({ value })}
          />
        )}
        <MoneyField
          label="Compra mínima"
          valueCents={values.minSubtotalCents}
          onValueChange={(minSubtotalCents) => set({ minSubtotalCents })}
        />
        <TextField
          label="Limite de usos"
          type="number"
          min={1}
          hint="Vazio: sem limite"
          value={values.usageLimit ?? ''}
          error={errors.usageLimit}
          onChange={(event) => set({ usageLimit: Number(event.target.value) || null })}
        />
        <TextField
          label="Válido até"
          type="date"
          hint="Vazio: sem data para acabar"
          value={toDateInput(values.expiresAt)}
          onChange={(event) => set({ expiresAt: endOfDay(event.target.value) })}
        />
      </div>
      <Checkbox
        label="Cupom ativo"
        checked={values.active}
        onChange={(event) => set({ active: event.target.checked })}
      />
      {message && <Alert tone="danger">{message}</Alert>}
      <div className={styles.actions}>
        <Button type="submit" loading={save.isPending}>
          Salvar cupom
        </Button>
        {coupon && (
          <ConfirmButton
            label="Excluir"
            question="Excluir este cupom?"
            explanation="Quem tiver o código não vai mais conseguir usar."
            mutation={remove}
            input={coupon.id}
            onDone={onDone}
          />
        )}
      </div>
    </form>
  );
}
