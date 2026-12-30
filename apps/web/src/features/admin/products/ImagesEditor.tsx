import type { ProductInput } from '@sanmoove/contracts';
import { Button, Card } from '@sanmoove/ui-kit';
import { useEffect, useRef } from 'react';
import styles from '../admin.module.css';
import { ImageInput } from '../ImageInput.tsx';

type Images = ProductInput['images'];
const MAX_IMAGES = 10;

interface ImagesEditorProps {
  images: Images;
  onChange: (update: (current: Images) => Images) => void;
}

export function ImagesEditor({ images, onChange }: ImagesEditorProps) {
  // Vários envios seguidos acontecem dentro da mesma função; a referência evita usar uma lista antiga.
  const latestChange = useRef(onChange);
  useEffect(() => {
    latestChange.current = onChange;
  });

  const add = (url: string) => latestChange.current((current) => [...current, { url, alt: '' }]);
  const remove = (url: string) =>
    onChange((current) => current.filter((image) => image.url !== url));
  const makeCover = (url: string) =>
    onChange((current) =>
      current.toSorted((a, b) => Number(b.url === url) - Number(a.url === url)),
    );

  return (
    <Card className={styles.stack}>
      <h2>Fotos</h2>
      <p className={styles.note}>
        Use fotos na vertical (4:5), com o mesmo fundo. A primeira é a capa.
      </p>
      <div className={styles.images}>
        {images.map(({ url }, index) => (
          <div key={url} className={styles.imageItem}>
            <img src={url} alt={`Foto ${index + 1}`} />
            {index > 0 && (
              <Button size="sm" variant="ghost" onClick={() => makeCover(url)}>
                Usar de capa
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => remove(url)}>
              Remover
            </Button>
          </div>
        ))}
      </div>
      {images.length < MAX_IMAGES && (
        <ImageInput label="Enviar fotos (JPG, PNG ou WebP, até 5 MB)" multiple onUploaded={add} />
      )}
    </Card>
  );
}
