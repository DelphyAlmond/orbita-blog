import axios from 'axios'
import api from './client'

export const fetchPosts = (params) => api.get('/posts', { params }).then((r) => r.data)
export const fetchCategories = () => api.get('/categories').then((r) => r.data)
export const fetchPost = (slug) => api.get(`/posts/${slug}`).then((r) => r.data)

export const fetchComments = (slug) => api.get(`/posts/${slug}/comments`).then((r) => r.data)
export const postComment = (slug, text) =>
  api.post(`/posts/${slug}/comments`, { text }).then((r) => r.data)
export const deleteComment = (id) => api.delete(`/comments/${id}`)

export const toggleLike = (slug) => api.post(`/posts/${slug}/like`).then((r) => r.data)
export const toggleBookmark = (slug) => api.post(`/posts/${slug}/bookmark`).then((r) => r.data)

export const summarizePost = (slug, payload = {}) =>
  api.post(`/posts/${slug}/summary`, payload).then((r) => r.data)
export const summarizeText = (payload) => api.post('/ai/summarize', payload).then((r) => r.data)

export const fetchAuthors = () => api.get('/authors').then((r) => r.data)
export const toggleSubscribe = (username) =>
  api.post(`/authors/${username}/subscribe`).then((r) => r.data)
export const fetchBookmarks = () => api.get('/users/me/bookmarks').then((r) => r.data)
export const fetchSubscriptions = () => api.get('/users/me/subscriptions').then((r) => r.data)

export const fetchAdminPosts = () => api.get('/admin/posts').then((r) => r.data)
export const fetchAdminStats = () => api.get('/admin/stats').then((r) => r.data)
export const createPost = (payload) => api.post('/posts', payload).then((r) => r.data)
export const updatePost = (id, payload) => api.put(`/posts/${id}`, payload).then((r) => r.data)
export const deletePost = (id) => api.delete(`/posts/${id}`)

export const uploadImage = (file) => {
  const formData = new FormData()
  formData.append('file', file)
  return api
    .post('/media/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then((r) => r.data)
}

export const loginRequest = (payload) =>
  api.post('/auth/login', payload, { skipAuthRefresh: true }).then((r) => r.data)
export const registerRequest = (payload) =>
  api.post('/auth/register', payload, { skipAuthRefresh: true }).then((r) => r.data)
export const logoutRequest = () =>
  api.post('/auth/logout', {}, { skipAuthRefresh: true }).then((r) => r.data)
export const refreshRequest = () =>
  axios.post('/api/auth/refresh', {}, { withCredentials: true }).then((r) => r.data)
export const fetchMe = () => api.get('/auth/me').then((r) => r.data)
