import { createRouter, createWebHistory } from 'vue-router'

import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Wajib login (diwarisi oleh semua child route /admin). */
    requiresAuth?: boolean
    /** Hanya untuk tamu; admin yang sudah login diarahkan ke dashboard. */
    guestOnly?: boolean
    /** Judul halaman (tab browser & topbar admin). */
    title?: string
    /** Halaman publik yang mengatur lebar & jarak section-nya sendiri (tanpa kontainer layout). */
    fullBleed?: boolean
  }
}

const APP_NAME = import.meta.env.VITE_APP_NAME

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (!to.hash) return { top: 0 }
    // Pindah dari halaman lain: tunggu transisi halaman selesai agar section-nya sudah ada di DOM.
    const delay = to.name === from.name ? 0 : 350
    return new Promise((resolve) => {
      window.setTimeout(() => resolve({ el: to.hash, behavior: 'smooth' }), delay)
    })
  },
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/PublicLayout.vue'),
      children: [
        {
          path: '',
          name: 'home',
          component: () => import('@/views/HomeView.vue'),
          meta: { title: 'Beranda', fullBleed: true },
        },
        {
          path: 'keranjang',
          name: 'cart',
          component: () => import('@/views/catalog/CartView.vue'),
          meta: { title: 'Keranjang' },
        },
        {
          path: 'katalog',
          name: 'catalog',
          component: () => import('@/views/catalog/CatalogView.vue'),
          meta: { title: 'Katalog Produk' },
        },
        {
          path: 'products/:slug',
          name: 'product-detail',
          component: () => import('@/views/catalog/ProductDetailView.vue'),
          meta: { title: 'Detail Produk' },
        },
      ],
    },
    {
      path: '/',
      component: () => import('@/layouts/AuthLayout.vue'),
      meta: { guestOnly: true },
      children: [
        {
          path: 'login',
          name: 'login',
          component: () => import('@/views/auth/LoginView.vue'),
          meta: { title: 'Login Admin' },
        },
        {
          path: 'forgot-password',
          name: 'forgot-password',
          component: () => import('@/views/auth/ForgotPasswordView.vue'),
          meta: { title: 'Lupa Kata Sandi' },
        },
        {
          path: 'reset-password',
          name: 'reset-password',
          component: () => import('@/views/auth/ResetPasswordView.vue'),
          meta: { title: 'Atur Ulang Kata Sandi' },
        },
      ],
    },
    {
      path: '/admin',
      component: () => import('@/layouts/AdminLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'admin-dashboard',
          component: () => import('@/views/admin/DashboardView.vue'),
          meta: { title: 'Dashboard' },
        },
        {
          path: 'categories',
          name: 'admin-categories',
          component: () => import('@/views/admin/CategoriesView.vue'),
          meta: { title: 'Kategori' },
        },
        {
          path: 'categories/:id(\\d+)',
          name: 'admin-category-detail',
          component: () => import('@/views/admin/CategoryDetailView.vue'),
          meta: { title: 'Detail Kategori' },
        },
        {
          path: 'products',
          name: 'admin-products',
          component: () => import('@/views/admin/ProductsView.vue'),
          meta: { title: 'Produk' },
        },
        {
          path: 'products/create',
          name: 'admin-product-create',
          component: () => import('@/views/admin/ProductFormView.vue'),
          meta: { title: 'Tambah Produk' },
        },
        {
          path: 'products/:id(\\d+)',
          name: 'admin-product-detail',
          component: () => import('@/views/admin/ProductDetailView.vue'),
          meta: { title: 'Detail Produk' },
        },
        {
          path: 'orders',
          name: 'admin-orders',
          component: () => import('@/views/admin/OrdersView.vue'),
          meta: { title: 'Pesanan' },
        },
        {
          path: 'orders/create',
          name: 'admin-order-create',
          component: () => import('@/views/admin/OrderFormView.vue'),
          meta: { title: 'Catat Pesanan' },
        },
        {
          path: 'orders/:id(\\d+)',
          name: 'admin-order-detail',
          component: () => import('@/views/admin/OrderDetailView.vue'),
          meta: { title: 'Detail Pesanan' },
        },
        {
          path: 'orders/:id(\\d+)/edit',
          name: 'admin-order-edit',
          component: () => import('@/views/admin/OrderFormView.vue'),
          meta: { title: 'Ubah Pesanan' },
        },
        {
          path: 'products/:id(\\d+)/edit',
          name: 'admin-product-edit',
          component: () => import('@/views/admin/ProductFormView.vue'),
          meta: { title: 'Ubah Produk' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('@/layouts/PublicLayout.vue'),
      children: [
        {
          path: '',
          name: 'not-found',
          component: () => import('@/views/NotFoundView.vue'),
          meta: { title: 'Halaman tidak ditemukan' },
        },
      ],
    },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && auth.isLoggedIn) {
    return { name: 'admin-dashboard' }
  }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · ${APP_NAME}` : APP_NAME
})

export default router
