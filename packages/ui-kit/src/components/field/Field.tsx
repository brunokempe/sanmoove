import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { classNames } from '../../lib/class-names.ts';
import { formatMoney, parseMoney } from '../../lib/money.ts';
import styles from './Field.module.css';

interface FieldMeta {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
}

interface ControlProps {
  id: string;
  className: string;
  'aria-invalid': boolean | undefined;
  'aria-describedby': string | undefined;
}

function FieldShell({
  label,
  hint,
  error,
  className,
  children,
}: FieldMeta & { className?: string | undefined; children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div className={classNames(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children({
        id,
        className: styles.control ?? '',
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={error ? styles.error : styles.hint}>
          {message}
        </p>
      )}
    </div>
  );
}

export type TextFieldProps = FieldMeta & InputHTMLAttributes<HTMLInputElement>;
export function TextField({ label, hint, error, className, ...input }: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={className}>
      {(control) => <input {...input} {...control} />}
    </FieldShell>
  );
}

export type TextAreaFieldProps = FieldMeta & TextareaHTMLAttributes<HTMLTextAreaElement>;
export function TextAreaField({ label, hint, error, className, ...textarea }: TextAreaFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={className}>
      {(control) => <textarea rows={5} {...textarea} {...control} />}
    </FieldShell>
  );
}

export type SelectFieldProps = FieldMeta & SelectHTMLAttributes<HTMLSelectElement>;
export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...select
}: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={className}>
      {(control) => (
        <select {...select} {...control}>
          {children}
        </select>
      )}
    </FieldShell>
  );
}

export type MoneyFieldProps = FieldMeta & {
  valueCents: number;
  onValueChange: (cents: number) => void;
  className?: string;
};
export function MoneyField({
  label,
  hint,
  error,
  className,
  valueCents,
  onValueChange,
}: MoneyFieldProps) {
  return (
    <TextField
      label={label}
      hint={hint}
      error={error}
      className={className}
      inputMode="numeric"
      value={formatMoney(valueCents)}
      onChange={(event) => onValueChange(parseMoney(event.target.value))}
    />
  );
}

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode;
  error?: string | undefined;
};
export function Checkbox({ label, error, className, ...input }: CheckboxProps) {
  return (
    <div className={className}>
      <label className={styles.checkbox}>
        <input type="checkbox" aria-invalid={error ? true : undefined} {...input} />
        <span>{label}</span>
      </label>
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
