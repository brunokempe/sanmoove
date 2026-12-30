import { useId } from 'react';
import { classNames } from '../../lib/class-names.ts';
import styles from './OptionPicker.module.css';

export interface PickerOption {
  value: string;
  label: string;
  /** Mostra uma amostra de cor ao lado do nome. */
  swatch?: string;
  disabled?: boolean;
}

export interface OptionPickerProps {
  legend: string;
  options: PickerOption[];
  value: string | null;
  onChange: (value: string) => void;
}

export function OptionPicker({ legend, options, value, onChange }: OptionPickerProps) {
  const name = useId();
  return (
    <fieldset>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label
            key={option.value}
            className={classNames(styles.option, option.disabled && styles.disabled)}
          >
            <input
              type="radio"
              name={name}
              className={styles.input}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            {option.swatch && (
              <span className={styles.swatch} style={{ background: option.swatch }} />
            )}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
