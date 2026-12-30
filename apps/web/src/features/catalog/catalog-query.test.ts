import { expect, it } from 'vitest';
import { readFilters, toApiQuery, writeFilters } from './catalog-query.ts';

it('lê e escreve os filtros no endereço sem perder nada', () => {
  const address =
    'busca=legging&genero=feminino&tamanho=P%2CM&cor=Preto&min=5000&ordem=price-asc&pagina=2';
  expect(writeFilters(readFilters(new URLSearchParams(address))).toString()).toBe(address);
});

it('descarta valores inválidos digitados no endereço', () => {
  const filters = readFilters(new URLSearchParams('genero=x&ordem=hack&pagina=-3&min=abc'));
  expect(filters).toMatchObject({ audiences: [], sort: 'relevance', page: 1, minPriceCents: null });
});

it('monta a consulta da API com a linha atual', () => {
  const filters = readFilters(new URLSearchParams('tamanho=P'));
  expect(toApiQuery(filters, { line: 'ballet' })).toBe('size=P&sort=relevance&page=1&line=ballet');
});
