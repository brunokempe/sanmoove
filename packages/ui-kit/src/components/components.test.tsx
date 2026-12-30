// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Logo, MoneyField, OptionPicker, Price, TextField } from '../index.ts';

afterEach(cleanup);

describe('componentes', () => {
  it('associa a mensagem de erro ao campo', () => {
    render(<TextField label="CEP" error="CEP inválido" />);
    const field = screen.getByLabelText('CEP');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(field.getAttribute('aria-describedby') ?? '');
    expect(message?.textContent).toBe('CEP inválido');
  });

  it('bloqueia o botão enquanto carrega', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Comprar
      </Button>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('lê valores digitados como centavos', () => {
    const onValueChange = vi.fn();
    render(<MoneyField label="Preço" valueCents={0} onValueChange={onValueChange} />);
    fireEvent.change(screen.getByLabelText('Preço'), { target: { value: '19990' } });
    expect(onValueChange).toHaveBeenCalledWith(19990);
  });

  it('mostra o desconto só quando o preço anterior é maior', () => {
    const { rerender } = render(<Price cents={7500} compareAtCents={10000} />);
    expect(screen.getByText('25% off')).toBeTruthy();
    rerender(<Price cents={7500} compareAtCents={7500} />);
    expect(screen.queryByText(/off/)).toBeNull();
  });

  it('não deixa escolher opção esgotada', () => {
    render(
      <OptionPicker
        legend="Tamanho"
        value={null}
        onChange={vi.fn()}
        options={[{ value: 'P', label: 'P', disabled: true }]}
      />,
    );
    expect((screen.getByLabelText('P') as HTMLInputElement).disabled).toBe(true);
  });

  it('dá ids únicos aos gradientes de cada logo', () => {
    const { container } = render(
      <>
        <Logo />
        <Logo variant="full" />
      </>,
    );
    const ids = [...container.querySelectorAll('linearGradient')].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
