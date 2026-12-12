import { http, HttpResponse } from 'msw'
import { IDEAS, IDEAS_HISTORIA } from '../datos'

/** Como el backend: las 3 ideas del feed y 2 historias. */
export const ideasHandlers = [
  http.post('*/api/ideas', () => HttpResponse.json([...IDEAS.slice(0, 3), ...IDEAS_HISTORIA])),
]
