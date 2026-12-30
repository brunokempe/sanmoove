import type { ReactNode } from 'react';
import { classNames } from '../../lib/class-names.ts';
import styles from './Alert.module.css';

export interface AlertProps {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  children: ReactNode;
}

export function Alert({ tone = 'info', children }: AlertProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={classNames(styles.alert, styles[tone])}
    >
      {children}
    </div>
  );
}
