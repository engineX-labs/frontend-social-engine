import { http, HttpResponse } from 'msw'
import { IDEAS } from '../datos'

export const ideasHandlers = [http.post('*/api/ideas', () => HttpResponse.json(IDEAS.slice(0, 3)))]
