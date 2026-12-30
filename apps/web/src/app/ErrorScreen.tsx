import { Button, EmptyState } from '@sanmoove/ui-kit';

export const ErrorScreen = () => (
  <EmptyState
    title="Algo falhou nesta página"
    description="Recarregue para tentar de novo. Seu carrinho continua salvo."
    action={<Button onClick={() => window.location.reload()}>Recarregar</Button>}
  />
);
