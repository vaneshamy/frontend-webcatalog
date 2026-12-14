/**
 * Mock adapter axios (SEMENTARA, sebelum backend siap). Aktif bila VITE_USE_MOCK=true.
 *
 * Meniru kontrak dan aturan API Laravel di backend-webcatalog/PLAN.md §5–6:
 * format Resource ({ data }, { data, meta }), auth Bearer, validasi 422, 404 produk non-published,
 * 409 hapus kategori berisi produk. Hapus folder ini setelah backend tersambung.
 */
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

import type { Category, PaginationMeta, Product, ProductStatus } from '@/types'
import { PRODUCT_STATUSES } from '@/types'
import {
  MOCK_ADMIN,
  MOCK_TOKEN,
  categories,
  nextId,
  products,
  uniqueSlug,
  type CategoryRow,
  type ProductRow,
} from './db'

type Body = Record<string, unknown>
type Params = Record<string, string | undefined>

interface Req {
  params: Params
  body: Body
  match: string[]
}

class HttpError {
  constructor(
    readonly status: number,
    readonly body: { message: string; errors?: Record<string, string[]> },
  ) {}
}

const notFound = (message = 'Data tidak ditemukan.') => new HttpError(404, { message })

// ---------------------------------------------------------------- resource

function toCategory(row: CategoryRow, onlyPublished = false): Category {
  const products_count = products.filter(
    (p) => p.category_id === row.id && (!onlyPublished || p.status === 'published'),
  ).length
  return { ...row, products_count }
}

function toProduct(row: ProductRow): Product {
  const { category_id, ...rest } = row
  const category = categories.find((c) => c.id === category_id)!
  return { ...rest, category: { id: category.id, name: category.name, slug: category.slug } }
}

function paginate<T>(rows: T[], params: Params, defaultPerPage: number) {
  const per_page = Math.min(Math.max(Number(params.per_page) || defaultPerPage, 1), 100)
  const total = rows.length
  const last_page = Math.max(1, Math.ceil(total / per_page))
  const current_page = Math.min(Math.max(Number(params.page) || 1, 1), last_page)
  const start = (current_page - 1) * per_page
  const data = rows.slice(start, start + per_page)
  const meta: PaginationMeta = {
    current_page,
    last_page,
    per_page,
    total,
    from: data.length ? start + 1 : null,
    to: data.length ? start + data.length : null,
  }
  return { data, meta }
}

const newestFirst = (a: { created_at: string; id: number }, b: { created_at: string; id: number }) =>
  b.created_at.localeCompare(a.created_at) || b.id - a.id

function findProduct(id: string): ProductRow {
  const row = products.find((p) => p.id === Number(id))
  if (!row) throw notFound('Produk tidak ditemukan.')
  return row
}

function findCategory(id: string): CategoryRow {
  const row = categories.find((c) => c.id === Number(id))
  if (!row) throw notFound('Kategori tidak ditemukan.')
  return row
}

// ---------------------------------------------------------------- validation

function fail(errors: Record<string, string[]>): never {
  const first = Object.values(errors)[0]?.[0] ?? 'Data tidak valid.'
  throw new HttpError(422, { message: first, errors })
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

function validateCategory(body: Body, ignoreId?: number) {
  const errors: Record<string, string[]> = {}
  const name = str(body.name)
  if (!name) errors.name = ['Nama kategori wajib diisi.']
  else if (name.length > 100) errors.name = ['Nama kategori maksimal 100 karakter.']
  else if (categories.some((c) => c.id !== ignoreId && c.name.toLowerCase() === name.toLowerCase()))
    errors.name = ['Nama kategori sudah digunakan.']
  if (Object.keys(errors).length) fail(errors)
  return { name, description: str(body.description) || null }
}

function validateProduct(body: Body) {
  const errors: Record<string, string[]> = {}
  const name = str(body.name)
  if (!name) errors.name = ['Nama produk wajib diisi.']
  else if (name.length > 150) errors.name = ['Nama produk maksimal 150 karakter.']

  const categoryId = Number(str(body.category_id))
  if (!str(body.category_id)) errors.category_id = ['Kategori wajib dipilih.']
  else if (!categories.some((c) => c.id === categoryId)) errors.category_id = ['Kategori tidak valid.']

  const priceRaw = str(body.price)
  const price = Number(priceRaw)
  if (!priceRaw) errors.price = ['Harga wajib diisi.']
  else if (Number.isNaN(price)) errors.price = ['Harga harus berupa angka.']
  else if (price < 0) errors.price = ['Harga tidak boleh negatif.']

  const stockRaw = str(body.stock)
  const stock = Number(stockRaw)
  if (!stockRaw) errors.stock = ['Stok wajib diisi.']
  else if (!Number.isInteger(stock)) errors.stock = ['Stok harus berupa bilangan bulat.']
  else if (stock < 0) errors.stock = ['Stok tidak boleh negatif.']

  const status = str(body.status) as ProductStatus
  if (!PRODUCT_STATUSES.includes(status)) errors.status = ['Status tidak valid.']

  const image = body.image
  if (image instanceof File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type))
      errors.image = ['Gambar harus berformat JPG, PNG, atau WEBP.']
    else if (image.size > 2 * 1024 * 1024) errors.image = ['Ukuran gambar maksimal 2 MB.']
  }

  if (Object.keys(errors).length) fail(errors)
  return {
    name,
    category_id: categoryId,
    price,
    stock,
    description: str(body.description) || null,
    status,
    image: image instanceof File ? image : null,
    remove_image: str(body.remove_image) === '1',
  }
}

// ---------------------------------------------------------------- routes

type Handler = (req: Req) => unknown
interface Route {
  method: string
  pattern: RegExp
  auth: boolean
  handler: Handler
  status?: number
}

const routes: Route[] = []
const route = (method: string, path: string, auth: boolean, handler: Handler, status?: number) =>
  routes.push({ method, pattern: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), auth, handler, status })

// Auth
route('post', '/auth/login', false, ({ body }) => {
  const email = str(body.email)
  const password = typeof body.password === 'string' ? body.password : ''
  const errors: Record<string, string[]> = {}
  if (!email) errors.email = ['Email wajib diisi.']
  else if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = ['Format email tidak valid.']
  if (!password) errors.password = ['Password wajib diisi.']
  if (Object.keys(errors).length) fail(errors)
  if (email.toLowerCase() !== MOCK_ADMIN.email || password !== MOCK_ADMIN.password)
    fail({ email: ['Email atau password salah.'] })
  const { password: _omit, ...user } = MOCK_ADMIN
  return { token: MOCK_TOKEN, user }
})
route('post', '/auth/logout', true, () => ({ message: 'Berhasil logout.' }))
route('get', '/auth/me', true, () => {
  const { password: _omit, ...user } = MOCK_ADMIN
  return { data: user }
})

// Katalog publik — hanya published
route('get', '/catalog/products', false, ({ params }) => {
  const search = (params.search ?? '').trim().toLowerCase()
  const category = categories.find((c) => c.slug === params.category)
  const rows = products
    .filter((p) => p.status === 'published')
    .filter((p) => !search || p.name.toLowerCase().includes(search))
    .filter((p) => !params.category || p.category_id === category?.id)
    .sort(newestFirst)
  const { data, meta } = paginate(rows, params, 12)
  return { data: data.map(toProduct), meta }
})
route('get', '/catalog/products/:slug', false, ({ match }) => {
  const row = products.find((p) => p.slug === decodeURIComponent(match[0]!) && p.status === 'published')
  if (!row) throw notFound('Produk tidak ditemukan.')
  return { data: toProduct(row) }
})
route('get', '/catalog/categories', false, () => ({
  data: [...categories].sort((a, b) => a.name.localeCompare(b.name)).map((c) => toCategory(c, true)),
}))

// Admin — dashboard
route('get', '/admin/dashboard', true, () => {
  const status_counts = Object.fromEntries(
    PRODUCT_STATUSES.map((s) => [s, products.filter((p) => p.status === s).length]),
  ) as Record<ProductStatus, number>
  return {
    data: {
      total_products: products.length,
      total_categories: categories.length,
      status_counts,
      latest_products: [...products].sort(newestFirst).slice(0, 5).map(toProduct),
    },
  }
})

// Admin — kategori
route('get', '/admin/categories', true, () => ({
  data: [...categories].sort((a, b) => a.name.localeCompare(b.name)).map((c) => toCategory(c)),
}))
route(
  'post',
  '/admin/categories',
  true,
  ({ body }) => {
    const input = validateCategory(body)
    const now = new Date().toISOString()
    const row: CategoryRow = {
      id: nextId(categories),
      ...input,
      slug: uniqueSlug(input.name, categories.map((c) => c.slug)),
      created_at: now,
      updated_at: now,
    }
    categories.push(row)
    return { data: toCategory(row) }
  },
  201,
)
route('get', '/admin/categories/:id', true, ({ match }) => ({ data: toCategory(findCategory(match[0]!)) }))
route('put', '/admin/categories/:id', true, ({ match, body }) => {
  const row = findCategory(match[0]!)
  const input = validateCategory(body, row.id)
  if (input.name !== row.name)
    row.slug = uniqueSlug(input.name, categories.filter((c) => c !== row).map((c) => c.slug))
  Object.assign(row, input, { updated_at: new Date().toISOString() })
  return { data: toCategory(row) }
})
route('delete', '/admin/categories/:id', true, ({ match }) => {
  const row = findCategory(match[0]!)
  const count = products.filter((p) => p.category_id === row.id).length
  if (count > 0)
    throw new HttpError(409, {
      message: `Kategori "${row.name}" masih memiliki ${count} produk dan tidak dapat dihapus.`,
    })
  categories.splice(categories.indexOf(row), 1)
  return { message: 'Kategori dihapus.' }
})

// Admin — produk
route('get', '/admin/products', true, ({ params }) => {
  const search = (params.search ?? '').trim().toLowerCase()
  const rows = products
    .filter((p) => !search || p.name.toLowerCase().includes(search))
    .filter((p) => !params.category_id || p.category_id === Number(params.category_id))
    .filter((p) => !params.status || p.status === params.status)
    .sort(newestFirst)
  const { data, meta } = paginate(rows, params, 10)
  return { data: data.map(toProduct), meta }
})
route(
  'post',
  '/admin/products',
  true,
  ({ body }) => {
    const { image, remove_image: _r, ...input } = validateProduct(body)
    const now = new Date().toISOString()
    const row: ProductRow = {
      id: nextId(products),
      ...input,
      slug: uniqueSlug(input.name, products.map((p) => p.slug)),
      image_url: image ? URL.createObjectURL(image) : null,
      created_at: now,
      updated_at: now,
    }
    products.push(row)
    return { data: toProduct(row) }
  },
  201,
)
route('get', '/admin/products/:id', true, ({ match }) => ({ data: toProduct(findProduct(match[0]!)) }))
route('put', '/admin/products/:id', true, ({ match, body }) => {
  const row = findProduct(match[0]!)
  const { image, remove_image, ...input } = validateProduct(body)
  if (input.name !== row.name)
    row.slug = uniqueSlug(input.name, products.filter((p) => p !== row).map((p) => p.slug))
  if (image || remove_image) {
    if (row.image_url?.startsWith('blob:')) URL.revokeObjectURL(row.image_url)
    row.image_url = image ? URL.createObjectURL(image) : null
  }
  Object.assign(row, input, { updated_at: new Date().toISOString() })
  return { data: toProduct(row) }
})
route('patch', '/admin/products/:id/status', true, ({ match, body }) => {
  const row = findProduct(match[0]!)
  const status = str(body.status) as ProductStatus
  if (!PRODUCT_STATUSES.includes(status)) fail({ status: ['Status tidak valid.'] })
  Object.assign(row, { status, updated_at: new Date().toISOString() })
  return { data: toProduct(row) }
})
route('delete', '/admin/products/:id', true, ({ match }) => {
  const row = findProduct(match[0]!)
  if (row.image_url?.startsWith('blob:')) URL.revokeObjectURL(row.image_url)
  products.splice(products.indexOf(row), 1)
  return { message: 'Produk dihapus.' }
})

// ---------------------------------------------------------------- adapter

function parseBody(data: unknown): Body {
  if (data instanceof FormData) return Object.fromEntries(data.entries())
  if (typeof data === 'string' && data) {
    try {
      return JSON.parse(data) as Body
    } catch {
      return {}
    }
  }
  return {}
}

function stringParams(params: unknown): Params {
  if (!params || typeof params !== 'object') return {}
  return Object.fromEntries(
    Object.entries(params as Record<string, unknown>)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  )
}

const delay = () => new Promise((r) => setTimeout(r, 300 + Math.random() * 300))

export async function mockAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  await delay()

  const body = parseBody(config.data)
  let method = (config.method ?? 'get').toLowerCase()
  if (method === 'post' && typeof body._method === 'string') method = body._method.toLowerCase()
  const path = (config.url ?? '').split('?')[0]!

  const respond = (status: number, data: unknown): AxiosResponse => ({
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
    request: {},
  })

  try {
    let found: { r: Route; match: string[] } | undefined
    for (const r of routes) {
      const m = r.pattern.exec(path)
      if (m && r.method === method) {
        found = { r, match: m.slice(1) }
        break
      }
    }
    if (!found) throw notFound('Endpoint tidak ditemukan.')

    if (found.r.auth && config.headers.Authorization !== `Bearer ${MOCK_TOKEN}`)
      throw new HttpError(401, { message: 'Unauthenticated.' })

    const data = found.r.handler({ params: stringParams(config.params), body, match: found.match })
    return respond(found.r.status ?? 200, data)
  } catch (e) {
    if (!(e instanceof HttpError)) throw e
    const response = respond(e.status, e.body)
    throw new AxiosError(
      e.body.message,
      e.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      response.request,
      response,
    )
  }
}
