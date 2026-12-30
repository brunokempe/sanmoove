import ReactMarkdown from 'react-markdown';
import styles from './ui.module.css';

/** Textos escritos no painel. HTML embutido é ignorado pela biblioteca, então não há risco de script. */
export const Markdown = ({ children }: { children: string }) => (
  <div className={styles.prose}>
    <ReactMarkdown>{children}</ReactMarkdown>
  </div>
);
