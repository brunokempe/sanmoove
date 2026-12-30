import { adminTheme, Button, Logo, ThemeProvider } from '@sanmoove/ui-kit';
import { Link, NavLink, Route, Routes } from 'react-router';
import { ApiError } from '../../shared/api/http.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { NotFound, QueryView } from '../../shared/ui/QueryView.tsx';
import styles from './admin.module.css';
import { useSession, useSignOut } from './admin-api.ts';
import { PagesPage } from './content/PagesPage.tsx';
import { PostsPage } from './content/PostsPage.tsx';
import { SettingsPage } from './content/SettingsPage.tsx';
import { DashboardPage } from './DashboardPage.tsx';
import { LoginPage } from './LoginPage.tsx';
import { ProductEditorPage } from './products/ProductEditorPage.tsx';
import { ProductsPage } from './products/ProductsPage.tsx';
import { StockPage } from './products/StockPage.tsx';
import { CouponsPage } from './sales/CouponsPage.tsx';
import { OrderDetailPage } from './sales/OrderDetailPage.tsx';
import { OrderListPage } from './sales/OrderListPage.tsx';
import { SubscribersPage } from './sales/SubscribersPage.tsx';

const SECTIONS = [
  ['/admin', 'Início'],
  ['/admin/pedidos', 'Pedidos'],
  ['/admin/pecas', 'Peças'],
  ['/admin/estoque', 'Estoque'],
  ['/admin/cupons', 'Cupons'],
  ['/admin/blog', 'Blog'],
  ['/admin/paginas', 'Páginas'],
  ['/admin/novidades', 'Assinantes'],
  ['/admin/loja', 'Dados da loja'],
] as const;

export function AdminApp() {
  usePageTitle('Painel');
  const session = useSession();
  const needsLogin = session.error instanceof ApiError && session.error.status === 401;
  return (
    <ThemeProvider theme={adminTheme} className={styles.app}>
      {needsLogin ? <LoginPage /> : <QueryView query={session}>{() => <AdminShell />}</QueryView>}
    </ThemeProvider>
  );
}

function AdminShell() {
  const signOut = useSignOut();
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link to="/admin" className={styles.logo}>
          <Logo title="SanMoove, painel" />
        </Link>
        <nav aria-label="Painel">
          {SECTIONS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/admin'}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.sidebarActions}>
          <a href="/" target="_blank" rel="noreferrer">
            Ver a loja
          </a>
          <Button
            variant="ghost"
            size="sm"
            loading={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            Sair
          </Button>
        </div>
      </aside>
      <main className={styles.content}>
        <Routes>
          <Route index element={<DashboardPage />} />
          <Route path="pedidos" element={<OrderListPage />} />
          <Route path="pedidos/:id" element={<OrderDetailPage />} />
          <Route path="pecas" element={<ProductsPage />} />
          <Route path="pecas/nova" element={<ProductEditorPage />} />
          <Route path="pecas/:id" element={<ProductEditorPage />} />
          <Route path="estoque" element={<StockPage />} />
          <Route path="cupons" element={<CouponsPage />} />
          <Route path="blog" element={<PostsPage />} />
          <Route path="paginas" element={<PagesPage />} />
          <Route path="novidades" element={<SubscribersPage />} />
          <Route path="loja" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
