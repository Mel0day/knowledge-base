const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  // Notes
  getCards: (search, tag) => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (tag) p.set('tag', tag)
    return request(`/cards?${p}`)
  },
  getCard: (id) => request(`/cards/${id}`),
  quickCapture: (content, source = '') =>
    request('/quick-capture', { method: 'POST', body: JSON.stringify({ content, source }) }),
  updateCard: (id, data) =>
    request(`/cards/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  processCard: (id) =>
    request(`/cards/${id}/process`, { method: 'POST' }),
  deleteCard: (id) => request(`/cards/${id}`, { method: 'DELETE' }),

  // Review
  getDueCards: () => request('/review/due'),
  getReviewQuestion: (id) => request(`/review/question/${id}`),
  submitReview: (id, rating) =>
    request(`/review/${id}`, { method: 'POST', body: JSON.stringify({ rating }) }),

  // Query
  query: (question, top_k = 5) =>
    request('/query', { method: 'POST', body: JSON.stringify({ question, top_k }) }),

  // Graph & stats
  getGraph: () => request('/graph'),
  getStats: () => request('/stats'),
}
