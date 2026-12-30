import type { ButtonHTMLAttributes } from 'react';
import { classNames } from '../../lib/class-names.ts';
import { Spinner } from '../spinner/Spinner.tsx';
import styles from './Button.module.css';

export interface ButtonStyle {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  fullWidth?: boolean;
}

/** Dá aparência de botão a outro elemento, como o `Link` do roteador. */
export const buttonClassName = ({
  variant = 'primary',
  size = 'md',
  fullWidth,
}: ButtonStyle = {}) =>
  classNames(styles.button, styles[variant], styles[size], fullWidth && styles.fullWidth);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyle {
  loading?: boolean;
}

export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classNames(buttonClassName({ variant, size, fullWidth }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner label={null} />}
      {children}
    </button>
  );
}
