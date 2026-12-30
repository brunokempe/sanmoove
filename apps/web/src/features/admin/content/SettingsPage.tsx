import { storeSettingsInput, type StoreSettingsDto } from '@sanmoove/contracts';
import { Alert, Button, Card, Checkbox, MoneyField, TextField } from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import { formatPostalCode } from '../../../shared/lib/format.ts';
import { useForm } from '../../../shared/lib/use-form.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useSaveSettings, useSettings } from '../admin-api.ts';

const DEFAULT_FREE_SHIPPING_CENTS = 29900;

export const SettingsPage = () => (
  <QueryView query={useSettings()}>{(settings) => <SettingsForm settings={settings} />}</QueryView>
);

function SettingsForm({ settings }: { settings: StoreSettingsDto }) {
  const save = useSaveSettings();
  const { values, set, errors, message, validate, showError } = useForm(
    storeSettingsInput,
    settings,
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const data = validate();
    if (data) save.mutate(data, { onError: showError });
  }

  return (
    <form className={styles.stack} onSubmit={submit} noValidate>
      <h1>Dados da loja</h1>
      <Card className={styles.stack}>
        <h2>Página inicial</h2>
        <div className={styles.fields}>
          <TextField
            label="Chamada principal"
            maxLength={60}
            value={values.heroTitle}
            error={errors.heroTitle}
            onChange={(event) => set({ heroTitle: event.target.value })}
          />
          <TextField
            label="Texto de apoio"
            maxLength={160}
            value={values.heroSubtitle}
            error={errors.heroSubtitle}
            onChange={(event) => set({ heroSubtitle: event.target.value })}
          />
          <TextField
            className={styles.full}
            label="Aviso no topo"
            hint="Vazio: o aviso não aparece."
            maxLength={120}
            value={values.announcement}
            error={errors.announcement}
            onChange={(event) => set({ announcement: event.target.value })}
          />
        </div>
      </Card>
      <Card className={styles.stack}>
        <h2>Contato e empresa</h2>
        <div className={styles.fields}>
          <TextField
            label="WhatsApp com DDD"
            type="tel"
            value={values.whatsapp}
            error={errors.whatsapp}
            onChange={(event) => set({ whatsapp: event.target.value })}
          />
          <TextField
            label="Instagram"
            hint="Cole o link do perfil ou o @. Vazio: o link não aparece."
            value={values.instagram}
            error={errors.instagram}
            onChange={(event) => set({ instagram: event.target.value })}
          />
          <TextField
            label="E-mail de contato"
            type="email"
            value={values.contactEmail}
            error={errors.contactEmail}
            onChange={(event) => set({ contactEmail: event.target.value })}
          />
          <TextField
            label="Razão social"
            value={values.companyName}
            error={errors.companyName}
            onChange={(event) => set({ companyName: event.target.value })}
          />
          <TextField
            label="CNPJ"
            value={values.cnpj}
            error={errors.cnpj}
            onChange={(event) => set({ cnpj: event.target.value })}
          />
          <TextField
            className={styles.full}
            label="Endereço da empresa"
            value={values.companyAddress}
            error={errors.companyAddress}
            onChange={(event) => set({ companyAddress: event.target.value })}
          />
        </div>
      </Card>
      <Card className={styles.stack}>
        <h2>Frete</h2>
        <div className={styles.fields}>
          <TextField
            label="CEP de onde os pedidos saem"
            inputMode="numeric"
            value={formatPostalCode(values.originPostalCode)}
            error={errors.originPostalCode}
            onChange={(event) => set({ originPostalCode: event.target.value })}
          />
          <TextField
            label="Dias para separar o pedido"
            type="number"
            min={0}
            max={30}
            value={values.handlingDays}
            error={errors.handlingDays}
            onChange={(event) => set({ handlingDays: Number(event.target.value) })}
          />
          <Checkbox
            label="Oferecer frete grátis na entrega mais barata"
            checked={values.freeShippingMinCents !== null}
            onChange={(event) =>
              set({
                freeShippingMinCents: event.target.checked ? DEFAULT_FREE_SHIPPING_CENTS : null,
              })
            }
          />
          {values.freeShippingMinCents !== null && (
            <MoneyField
              label="Em compras a partir de"
              valueCents={values.freeShippingMinCents}
              onValueChange={(freeShippingMinCents) => set({ freeShippingMinCents })}
            />
          )}
          <TextField
            className={styles.full}
            label="Cidade com entrega e retirada grátis"
            hint="Quem informa um CEP desta faixa vê só estas duas opções. Vazio: a regra fica desligada. O local de retirada é o endereço da empresa."
            value={values.localCity}
            error={errors.localCity}
            onChange={(event) => set({ localCity: event.target.value })}
          />
          <TextField
            label="CEP inicial da cidade"
            inputMode="numeric"
            value={formatPostalCode(values.localPostalCodeStart)}
            error={errors.localPostalCodeStart}
            onChange={(event) => set({ localPostalCodeStart: event.target.value })}
          />
          <TextField
            label="CEP final da cidade"
            inputMode="numeric"
            value={formatPostalCode(values.localPostalCodeEnd)}
            error={errors.localPostalCodeEnd}
            onChange={(event) => set({ localPostalCodeEnd: event.target.value })}
          />
        </div>
      </Card>
      <Card className={styles.stack}>
        <h2>Parcelamento sem juros</h2>
        <div className={styles.fields}>
          <TextField
            label="Máximo de parcelas"
            type="number"
            min={1}
            max={12}
            value={values.maxInstallments}
            error={errors.maxInstallments}
            onChange={(event) => set({ maxInstallments: Number(event.target.value) })}
          />
          <MoneyField
            label="Valor mínimo da parcela"
            valueCents={values.minInstallmentCents}
            error={errors.minInstallmentCents}
            onValueChange={(minInstallmentCents) => set({ minInstallmentCents })}
          />
        </div>
      </Card>
      {message && <Alert tone="danger">{message}</Alert>}
      {save.isSuccess && <Alert tone="success">Dados salvos. A loja já está atualizada.</Alert>}
      <div>
        <Button type="submit" loading={save.isPending}>
          Salvar dados
        </Button>
      </div>
    </form>
  );
}
