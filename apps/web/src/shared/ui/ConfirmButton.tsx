import { Alert, Button, Dialog } from '@sanmoove/ui-kit';
import type { UseMutationResult } from '@tanstack/react-query';
import { useState } from 'react';
import styles from './ui.module.css';

interface ConfirmButtonProps<Input> {
  label: string;
  question: string;
  explanation: string;
  mutation: UseMutationResult<unknown, Error, Input>;
  input: Input;
  onDone?: () => void;
}

/** Botão para ações sem volta: só executa depois da confirmação. */
export function ConfirmButton<Input>(props: ConfirmButtonProps<Input>) {
  const { label, question, explanation, mutation, input, onDone } = props;
  const [open, setOpen] = useState(false);
  const confirm = () =>
    mutation.mutate(input, {
      onSuccess: () => {
        setOpen(false);
        onDone?.();
      },
    });
  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog open={open} title={question} onClose={() => setOpen(false)}>
        <div className={styles.confirm}>
          <p>{explanation}</p>
          {mutation.isError && <Alert tone="danger">{mutation.error.message}</Alert>}
          <div className={styles.confirmActions}>
            <Button variant="danger" loading={mutation.isPending} onClick={confirm}>
              {label}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Voltar
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
