import { getAccessToken, setAccessToken, refreshSessionGlobally } from '../context/AuthContext'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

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

  let response = await fetch(`${BASE_URL}${endpoint}`, config)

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

  const data = await response.json()
  if (!response.ok) {
    const err = new Error(data.message || 'API request failed.')
    err.status = response.status
    err.errors = data.errors || null
    throw err
  }
  return data
}
