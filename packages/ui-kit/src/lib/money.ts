const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatMoney = (cents: number) => formatter.format(cents / 100);

/** Lê os dígitos como centavos, do jeito que maquininhas fazem: "1", "19", "199" → R$ 1,99. */
export const parseMoney = (typed: string) => Number(typed.replace(/\D/g, '').slice(0, 10));
