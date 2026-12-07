import {
  infiniteQueryOptions,
  queryOptions,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query'
import type { CabeceraDelFeed, FiltroRed, PaginaDelFeed } from '@/domain/feed'
import { apiFetch } from './http'

export const feedQuery = (red: FiltroRed = 'todas') =>
  infiniteQueryOptions({
    queryKey: ['feed', red],
    queryFn: ({ pageParam }) =>
      apiFetch<PaginaDelFeed>('/api/feed', {
        params: {
          ...(pageParam ? { cursor: pageParam } : {}),
          ...(red === 'todas' ? {} : { red }),
        },
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.siguiente,
    staleTime: 60_000,
  })

export const cabeceraFeedQuery = () =>
  queryOptions({
    queryKey: ['feed', 'cabecera'],
    queryFn: () => apiFetch<CabeceraDelFeed>('/api/feed/cabecera'),
    staleTime: 60_000,
  })

export const useFeed = (red: FiltroRed) => useInfiniteQuery(feedQuery(red))
export const useCabeceraFeed = () => useQuery(cabeceraFeedQuery())
