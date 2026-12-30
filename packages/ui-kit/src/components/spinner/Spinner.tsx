import styles from './Spinner.module.css';

export function Spinner({ label = 'Carregando' }: { label?: string | null }) {
  return (
    <span
      className={styles.spinner}
      {...(label ? { role: 'status', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
