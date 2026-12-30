import { useEffect } from 'react';

/** Atualiza o título durante a navegação; na primeira carga quem preenche as metatags é a API. */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} | SanMoove`;
  }, [title]);
}
