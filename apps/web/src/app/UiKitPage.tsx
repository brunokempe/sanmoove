import {
  adminTheme,
  Alert,
  Badge,
  brand,
  Button,
  Card,
  Checkbox,
  lightTheme,
  Logo,
  MoneyField,
  nightTheme,
  OptionPicker,
  Price,
  QuantityStepper,
  SelectField,
  TextField,
  ThemeProvider,
  type Theme,
} from '@sanmoove/ui-kit';
import { useState } from 'react';
import styles from './UiKitPage.module.css';

const THEMES: Record<string, Theme> = {
  Loja: lightTheme,
  'Áreas escuras': nightTheme,
  Painel: adminTheme,
};

/** Vitrine dos componentes, disponível só em desenvolvimento. */
export function UiKitPage() {
  const [themeName, setThemeName] = useState('Loja');
  const [size, setSize] = useState('M');
  const [color, setColor] = useState('Pink');
  const [quantity, setQuantity] = useState(1);
  const [cents, setCents] = useState(15990);
  const isNight = themeName === 'Áreas escuras';

  return (
    <ThemeProvider theme={THEMES[themeName] ?? lightTheme} className={styles.page}>
      <header className={styles.header}>
        <Logo variant="full" tone={isNight ? 'mono' : 'brand'} className={styles.logo} />
        <OptionPicker
          legend="Tema"
          value={themeName}
          onChange={setThemeName}
          options={Object.keys(THEMES).map((name) => ({ value: name, label: name }))}
        />
      </header>
      <section className={styles.swatches}>
        {Object.entries(brand).map(([name, hex]) => (
          <div key={name} style={{ background: hex }}>
            {name}
            <br />
            {hex}
          </div>
        ))}
      </section>
      <section>
        <p className={styles.display}>Movimente-se</p>
        <h1>Título de página</h1>
        <h2>Título de seção</h2>
        <p>Texto corrido em Metropolis, com leitura confortável em telas pequenas.</p>
      </section>
      <Card className={styles.grid}>
        <div className={styles.row}>
          <Button>Comprar agora</Button>
          <Button variant="secondary">Adicionar ao carrinho</Button>
          <Button variant="ghost">Remover</Button>
          <Button variant="danger">Excluir</Button>
          <Button loading>Salvando</Button>
          <Button disabled>Indisponível</Button>
        </div>
        <div className={styles.row}>
          <Badge>Oculta</Badge>
          <Badge tone="accent">Pago</Badge>
          <Badge tone="success">Entregue</Badge>
          <Badge tone="warning">Aguardando</Badge>
          <Badge tone="danger">Cancelado</Badge>
        </div>
        <Price size="lg" cents={cents} compareAtCents={19990} />
        <OptionPicker
          legend="Cor"
          value={color}
          onChange={setColor}
          options={[
            { value: 'Pink', label: 'Pink', swatch: brand.magenta },
            { value: 'Marinho', label: 'Marinho', swatch: brand.navy },
          ]}
        />
        <OptionPicker
          legend="Tamanho"
          value={size}
          onChange={setSize}
          options={['P', 'M', 'G'].map((value) => ({
            value,
            label: value,
            disabled: value === 'G',
          }))}
        />
        <QuantityStepper label="Quantidade" value={quantity} max={5} onChange={setQuantity} />
        <TextField label="E-mail" placeholder="voce@exemplo.com" hint="Usamos só para o pedido." />
        <TextField label="CEP" defaultValue="123" error="Informe um CEP com 8 dígitos" />
        <MoneyField label="Preço" valueCents={cents} onValueChange={setCents} />
        <SelectField label="Estado">
          <option>SP</option>
          <option>RJ</option>
        </SelectField>
        <Checkbox label="Aceito receber novidades" defaultChecked />
        <Alert>Informação</Alert>
        <Alert tone="success">Tudo certo</Alert>
        <Alert tone="warning">Atenção</Alert>
        <Alert tone="danger">Algo falhou</Alert>
      </Card>
    </ThemeProvider>
  );
}
