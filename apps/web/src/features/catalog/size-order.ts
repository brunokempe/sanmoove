const LETTER_SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG'];

/** Infantil e numeração primeiro, depois PP a XGG, plus (G1, G2…) e, por fim, tamanho único e outros. */
function rank(size: string): [group: number, position: number] {
  const normalized = size.trim().toUpperCase();
  if (/^\d+$/.test(normalized)) return [0, Number(normalized)];
  const letter = LETTER_SIZES.indexOf(normalized);
  if (letter >= 0) return [1, letter];
  const plus = /^G(\d+)$/.exec(normalized);
  return plus ? [2, Number(plus[1])] : [3, 0];
}

export function compareSizes(first: string, second: string): number {
  const [firstGroup, firstPosition] = rank(first);
  const [secondGroup, secondPosition] = rank(second);
  return firstGroup - secondGroup || firstPosition - secondPosition || first.localeCompare(second);
}
