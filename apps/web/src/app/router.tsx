import { createBrowserRouter } from 'react-router';
import { CartPage } from '../features/cart/CartPage.tsx';
import { CatalogPage } from '../features/catalog/CatalogPage.tsx';
import { ProductPage } from '../features/catalog/ProductPage.tsx';
import { SalesOnly } from '../features/store/SalesOnly.tsx';
import { NotFound } from '../shared/ui/QueryView.tsx';
import { ErrorScreen } from './ErrorScreen.tsx';
import { HomePage } from './HomePage.tsx';
import { StoreLayout } from './StoreLayout.tsx';

/** Início, catálogo, peça e carrinho carregam de imediato; o resto é baixado quando a pessoa chega lá. */
export const router = createBrowserRouter([
  {
    Component: StoreLayout,
    ErrorBoundary: ErrorScreen,
    children: [
      { index: true, Component: HomePage },
      { path: 'produtos', element: <CatalogPage key="all" /> },
      { path: 'ofertas', element: <CatalogPage key="sale" onSale /> },
      { path: 'linha/:line', Component: CatalogPage },
      { path: 'produto/:slug', Component: ProductPage },
      {
        path: 'carrinho',
        element: (
          <SalesOnly>
            <CartPage />
          </SalesOnly>
        ),
      },
      {
        path: 'finalizar',
        lazy: async () => {
          const { CheckoutPage } = await import('../features/checkout/CheckoutPage.tsx');
          return {
            element: (
              <SalesOnly>
                <CheckoutPage />
              </SalesOnly>
            ),
          };
        },
      },
      {
        path: 'pedido',
        lazy: async () => ({
          Component: (await import('../features/orders/OrdersPage.tsx')).OrdersPage,
        }),
      },
      {
        path: 'pedido/:code',
        lazy: async () => ({
          Component: (await import('../features/orders/OrderPage.tsx')).OrderPage,
        }),
      },
      {
        path: 'blog',
        lazy: async () => ({
          Component: (await import('../features/content/BlogPage.tsx')).BlogPage,
        }),
      },
      {
        path: 'blog/:slug',
        lazy: async () => ({
          Component: (await import('../features/content/PostPage.tsx')).PostPage,
        }),
      },
      {
        path: 'institucional/:slug',
        lazy: async () => ({
          Component: (await import('../features/content/InstitutionalPage.tsx')).InstitutionalPage,
        }),
      },
      {
        path: 'entrar',
        lazy: async () => ({
          Component: (await import('../features/account/SignInPage.tsx')).SignInPage,
        }),
      },
      {
        path: 'cadastrar',
        lazy: async () => ({
          Component: (await import('../features/account/RegisterPage.tsx')).RegisterPage,
        }),
      },
      {
        path: 'conta',
        lazy: async () => ({
          Component: (await import('../features/account/AccountPage.tsx')).AccountPage,
        }),
      },
      { path: '*', Component: NotFound },
    ],
  },
  {
    path: 'admin/*',
    ErrorBoundary: ErrorScreen,
    // O painel só é baixado por quem entra nele.
    lazy: async () => ({ Component: (await import('../features/admin/AdminApp.tsx')).AdminApp }),
  },
  ...(import.meta.env.DEV
    ? [
        {
          path: 'ui-kit',
          lazy: async () => ({ Component: (await import('./UiKitPage.tsx')).UiKitPage }),
        },
      ]
    : []),
]);
