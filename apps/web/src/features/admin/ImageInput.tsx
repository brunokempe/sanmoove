import { Alert, Spinner } from '@sanmoove/ui-kit';
import type { ChangeEvent } from 'react';
import styles from './admin.module.css';
import { useUploadImage } from './admin-api.ts';

interface ImageInputProps {
  label: string;
  multiple?: boolean;
  onUploaded: (url: string) => void;
}

export function ImageInput({ label, multiple = false, onUploaded }: ImageInputProps) {
  const upload = useUploadImage();

  async function send(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const files = [...(input.files ?? [])];
    // Uma por vez, para as fotos entrarem na ordem em que foram escolhidas.
    for (const file of files) {
      const result = await upload.mutateAsync(file).catch(() => null);
      if (!result) break;
      onUploaded(result.url);
    }
    input.value = '';
  }

  return (
    <div className={styles.stack}>
      <label className={styles.upload}>
        {upload.isPending ? <Spinner label="Enviando" /> : label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={multiple}
          disabled={upload.isPending}
          onChange={send}
        />
      </label>
      {upload.isError && <Alert tone="danger">{upload.error.message}</Alert>}
    </div>
  );
}
