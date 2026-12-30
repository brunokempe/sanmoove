// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError } from '../api/http.ts';
import { useForm } from './use-form.ts';

const schema = z.object({ name: z.string().min(2, 'Informe o nome') });
const setup = () => renderHook(() => useForm(schema, { name: '' })).result;

it('só mostra erros depois do envio e os remove quando o campo é corrigido', () => {
  const form = setup();
  expect(form.current.errors).toEqual({});
  act(() => void form.current.validate());
  expect(form.current.errors).toEqual({ name: 'Informe o nome' });
  act(() => form.current.set({ name: 'Ana' }));
  expect(form.current.errors).toEqual({});
  expect(form.current.message).toBeNull();
});

it('mostra a falha da API até a próxima alteração', () => {
  const form = setup();
  const error = new ApiError(400, {
    code: 'x',
    message: 'Recusado',
    fields: { name: 'Já existe' },
  });
  act(() => form.current.showError(error));
  expect(form.current).toMatchObject({ message: 'Recusado', errors: { name: 'Já existe' } });
  act(() => form.current.set({ name: 'Bia' }));
  expect(form.current.message).toBeNull();
});
