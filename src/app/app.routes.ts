import { Routes } from '@angular/router';
import { shopUnsavedChangesGuard } from './views/shop/shop-unsaved-changes.guard';
import { HomeView } from './views/home/home';

export const routes: Routes = [
  {
    path: '',
    component: HomeView,
    title: 'Friendly E-Shop | Panel',
  },
  {
    path: 'auth/verify-email',
    loadComponent: () =>
      import('./views/auth/verify-email').then((module) => module.VerifyEmailView),
    title: 'Verificar email | Friendly E-Shop',
    data: { fullScreen: true },
  },
  {
    path: 'auth/reset-password',
    loadComponent: () =>
      import('./views/auth/reset-password').then((module) => module.ResetPasswordView),
    title: 'Restablecer contraseña | Friendly E-Shop',
    data: { fullScreen: true },
  },
  {
    path: 'auth',
    loadComponent: () => import('./views/auth/auth').then((module) => module.AuthView),
    title: 'Iniciar sesión | Friendly E-Shop',
    data: { fullScreen: true },
  },
  {
    path: 'catalog',
    loadComponent: () =>
      import('./views/catalog-list/catalog-list').then((module) => module.CatalogListView),
    title: 'Catálogo | Friendly E-Shop',
  },
  {
    path: 'catalog/new',
    loadComponent: () =>
      import('./views/catalog-form/catalog-form').then((module) => module.CatalogFormView),
    title: 'Nuevo producto | Friendly E-Shop',
  },
  {
    path: 'catalog/:id/edit',
    loadComponent: () =>
      import('./views/catalog-form/catalog-form').then((module) => module.CatalogFormView),
    title: 'Editar producto | Friendly E-Shop',
  },
  {
    path: 'shop',
    loadComponent: () => import('./views/shop/shop').then((module) => module.ShopView),
    title: 'Mi tienda | Friendly E-Shop',
    canDeactivate: [shopUnsavedChangesGuard],
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./views/categories/categories').then((module) => module.CategoriesView),
    title: 'Categorías | Friendly E-Shop',
  },
  {
    path: 'ventas',
    loadComponent: () =>
      import('./views/sales-list/sales-list').then((module) => module.SalesListView),
    title: 'Ventas realizadas | Friendly E-Shop',
  },
  {
    path: 'ventas/:orderId',
    loadComponent: () =>
      import('./views/sales-detail/sale-detail').then((module) => module.SaleDetailView),
    title: 'Detalle de venta | Friendly E-Shop',
  },
  {
    path: 'shop-settings',
    loadComponent: () =>
      import('./views/shop-settings/shop-settings').then((module) => module.ShopSettingsView),
    title: 'Configuraciones de tienda | Friendly E-Shop',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
