import { useEffect, useState } from 'react'
import { api, type CatalogItem, type GachaData } from '../../lib/api'

const EMPTY_GACHA: GachaData = { boxes: [], odds: [], drops: [], rarities: [] }

/** Item catalog + gacha box info (odds, contents). Loaded once per visit. */
export function useCatalog() {
  const [items, setItems] = useState<CatalogItem[]>([])
  const [gacha, setGacha] = useState<GachaData>(EMPTY_GACHA)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.getCatalog(), api.getGachaData()])
      .then(([catalog, g]) => {
        if (cancelled) return
        setItems(catalog)
        setGacha(g)
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Could not load the shop.'))
    return () => {
      cancelled = true
    }
  }, [])

  return { items, gacha, error }
}

export type Catalog = ReturnType<typeof useCatalog>
