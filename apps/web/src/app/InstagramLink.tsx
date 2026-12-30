import { useStore } from '../features/store/store-api.ts';
import { InstagramIcon } from './icons.tsx';

/** O perfil é definido em "Dados da loja"; sem ele, o link não aparece. */
export function InstagramLink({ className }: { className?: string | undefined }) {
  const { data: store } = useStore();
  if (!store?.instagram) return null;
  return (
    <a
      className={className}
      href={`https://www.instagram.com/${store.instagram}/`}
      target="_blank"
      rel="noreferrer"
    >
      <InstagramIcon />@{store.instagram}
    </a>
  );
}
