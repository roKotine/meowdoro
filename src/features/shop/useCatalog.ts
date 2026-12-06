import { useEffect, useState } from 'react'
import { api, type CatalogItem } from '../../lib/api'

/** The item catalog (prices, names, sprites). Loaded once per page visit. */
export function useCatalog() {
  const [items, setItems] = useState<CatalogItem[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .getCatalog()
      .then((data) => !cancelled && setItems(data))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Could not load the shop.'))
    return () => {
      cancelled = true
    }
  }, [])

  return { items, error }
}
