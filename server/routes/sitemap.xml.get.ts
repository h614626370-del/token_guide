import { defineEventHandler, setHeader } from 'h3'
import { getPublicRequestOrigin } from '../utils/request-url'
import { getConfiguredMainSiteOrigin, getPublicSiteConfig } from '../utils/site-config'
import { listPublicCommunityCategories, listPublishedCommunityPaths } from '../domain/community/service'
import { listPublishedGamePaths } from '../domain/games/service'

const guidePaths = [
  '/',
  '/member',
  '/integration',
  '/install',
  '/playground',
  '/pricing',
  '/community',
  '/feedback',
  '/games',
  '/games/category/board',
  '/games/category/arcade',
  '/games/category/puzzle',
  '/games/category/training',
  '/games/category/adventure',
]

export default defineEventHandler(async (event) => {
  const requestOrigin = getPublicRequestOrigin(event)
  const site = getPublicSiteConfig(event)
  const mainOrigin = new URL(site.main_site_url).origin
  const categoryPaths = listPublicCommunityCategories().map(category => `/community/${category.slug}`)
  const detailPaths = [
    ...listPublishedCommunityPaths().map(item => `/community/${item.category}/${item.slug}`),
    ...listPublishedGamePaths().map(item => `/games/${item.slug}`),
  ]
  let paths: string[]
  if (requestOrigin === mainOrigin) {
    paths = ['/']
    // The default main origin can come from the request Host; only fetch a saved target.
    if (getConfiguredMainSiteOrigin() === mainOrigin) {
      const timeoutMs = Number(useRuntimeConfig(event).upstreamTimeoutMs || 8000)
      paths.push(...await listTutorialPaths(mainOrigin, timeoutMs))
    }
  } else {
    paths = [...guidePaths, ...detailPaths]
  }
  const urls = paths.map(path => new URL(path, `${requestOrigin}/`).toString())

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=600')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => `  <url><loc>${escapeXml(url)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n')
})

type TutorialPage = {
  code: number
  data?: {
    items: Array<{ id: number, visibility?: string, published?: boolean } | null>
    pages: number
  }
}

async function listTutorialPaths(origin: string, timeoutMs: number) {
  const endpoint = new URL('/api/v1/public/tutorials', origin)
  endpoint.search = new URLSearchParams({ search: '', page: '1', page_size: '20', timezone: 'Asia/Shanghai' }).toString()
  const paths = new Set<string>()

  try {
    const signal = AbortSignal.timeout(timeoutMs)
    let pages = 1
    for (let page = 1; page <= pages; page += 1) {
      endpoint.searchParams.set('page', String(page))
      const response = await fetch(endpoint, {
        headers: { accept: 'application/json' },
        redirect: 'error',
        signal,
      })
      if (!response.ok) return []

      const payload = await response.json() as TutorialPage
      const data = payload?.data
      if (payload?.code !== 0 || !Array.isArray(data?.items)) return []
      if (page === 1) {
        if (!Number.isSafeInteger(data.pages) || data.pages < 0) return []
        pages = data.pages
      }

      for (const item of data.items) {
        if (!item || !Number.isSafeInteger(item.id) || item.id <= 0) continue
        if (item.visibility !== undefined && item.visibility !== 'public') continue
        if (item.published !== undefined && item.published !== true) continue
        paths.add(`/tutorials/${item.id}`)
      }
    }

    return [...paths]
  } catch {
    return []
  }
}

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}
