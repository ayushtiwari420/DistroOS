import { getAccessToken, setAccessToken, refreshSessionGlobally } from '../context/AuthContext'

// Ensure BASE_URL is clean and always points to the /api namespace
const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '')
const BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`

export const apiClient = async (endpoint, options = {}) => {
  const token = getAccessToken()
  const isFormData = options.body instanceof FormData

  const headers = {
    ...(!isFormData && { 'Content-Type': 'application/json' }),
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  }

  const config = {
    credentials: 'include',
    ...options,
    headers,
  }

  let response
  try {
    response = await fetch(`${BASE_URL}${endpoint}`, config)
  } catch (networkErr) {
    const err = new Error(`Cannot connect to server (${BASE_URL}). The backend may be sleeping or unreachable.`)
    err.status = 0
    err.original = networkErr
    throw err
  }

  // Handle 401 Unauthorized — Attempt silent refresh if token expired
  if (response.status === 401 && !options._retry && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
    options._retry = true

    try {
      const newToken = await refreshSessionGlobally()
      if (newToken) {
        setAccessToken(newToken)
        headers.Authorization = `Bearer ${newToken}`
        response = await fetch(`${BASE_URL}${endpoint}`, { ...config, headers })
      } else {
        const err = new Error('Session expired. Please login again.')
        err.status = 401
        throw err
      }
    } catch (err) {
      throw err
    }
  }

  // Safely parse JSON or text response
  let data
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = {}
    }
  } else {
    const text = await response.text()
    data = { message: text || `HTTP ${response.status} Error` }
  }

  if (!response.ok) {
    const err = new Error(data?.message || `API request failed with status ${response.status}.`)
    err.status = response.status
    err.errors = data?.errors || null
    throw err
  }

  return data
}
