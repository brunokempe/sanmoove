import type { ReactNode } from 'react';
import { Logo } from '../logo/Logo.tsx';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <Logo variant="symbol" tone="mono" title={null} className={styles.mark} />
      <h2 className={styles.title}>{title}</h2>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
