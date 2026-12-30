import { useStore } from '../features/store/store-api.ts';
import { whatsappUrl } from '../features/store/whatsapp.ts';
import { WhatsAppIcon } from './icons.tsx';
import styles from './WhatsAppButton.module.css';

export function WhatsAppButton() {
  const { data: store } = useStore();
  if (!store?.whatsapp) return null;
  return (
    <a
      className={styles.button}
      href={whatsappUrl(store.whatsapp)}
      target="_blank"
      rel="noreferrer"
      aria-label="Falar com a SanMoove no WhatsApp"
    >
      <WhatsAppIcon />
      <span className={styles.label}>Tire suas dúvidas</span>
    </a>
  );
}
