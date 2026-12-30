import { useSyncExternalStore } from 'react';

export interface PersistentStore<T> {
  get(): T;
  set(update: (current: T) => T): void;
  use(): T;
}

/** Estado guardado no navegador e sincronizado entre abas. `parse` protege contra dados antigos ou corrompidos. */
export function createPersistentStore<T>(
  key: string,
  parse: (stored: unknown) => T,
): PersistentStore<T> {
  const listeners = new Set<() => void>();
  const read = (): T => {
    try {
      return parse(JSON.parse(localStorage.getItem(key) ?? 'null'));
    } catch {
      return parse(null);
    }
  };
  let state = read();
  const notify = () => listeners.forEach((listener) => listener());

  window.addEventListener('storage', (event) => {
    if (event.key !== key) return;
    state = read();
    notify();
  });

  const get = () => state;
  return {
    get,
    set(update) {
      state = update(state);
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // Navegação privada pode bloquear o armazenamento; o estado segue valendo nesta aba.
      }
      notify();
    },
    use: () =>
      useSyncExternalStore((listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      }, get),
  };
}
