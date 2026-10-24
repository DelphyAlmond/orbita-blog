import { Outlet, Route, Routes } from 'react-router-dom'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import FeedPage from './pages/FeedPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import PostPage from './pages/PostPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SubscriptionsPage from './pages/SubscriptionsPage.jsx'
import AdminPostsPage from './pages/admin/AdminPostsPage.jsx'
import PostEditorPage from './pages/admin/PostEditorPage.jsx'
import SummarizerPage from './pages/admin/SummarizerPage.jsx'

function Layout() {
  return (
    <div className="min-h-screen bg-[var(--page)] text-[var(--ink)] transition-colors">
      <Header />
      <main className="mx-auto w-full max-w-[1234px] px-4 pb-10 pt-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<FeedPage />} />
      <Route element={<Layout />}>
        <Route path="/subscriptions" element={<SubscriptionsPage />} />
        <Route path="/post/:slug" element={<PostPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="author">
              <AdminPostsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/new"
          element={
            <ProtectedRoute role="author">
              <PostEditorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/edit/:id"
          element={
            <ProtectedRoute role="author">
              <PostEditorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/summarizer"
          element={
            <ProtectedRoute role="author">
              <SummarizerPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
