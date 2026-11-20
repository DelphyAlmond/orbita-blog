export const samplePost = {
  id: 1,
  slug: 'sample-post',
  title: 'Городское утро',
  summary: 'Утро в большом городе начинается с шума трамваев и запаха свежего кофе.',
  cover_url: '/covers/post-photo.jpg',
  category: 'lifestyle',
  quote: 'Утро задаёт тон дня',
  quote_author: 'author',
  track_title: 'Morning Orbit',
  track_artist: 'authors',
  views: 120,
  published_at: '2026-12-15T10:00:00',
  author: { id: 1, username: 'author', avatar_url: '', bio: 'Автор блога' },
  likes_count: 2,
  comments_count: 1,
  is_liked: false,
  is_bookmarked: false,
  reading_minutes: 2,
}

export const samplePostFull = {
  ...samplePost,
  content_html: '<h2>Первый заголовок</h2><p>Полный текст статьи для проверки.</p>',
  content_text: 'Первый заголовок Полный текст статьи для проверки.',
  status: 'published',
  created_at: '2026-12-15T10:00:00',
  updated_at: '2026-12-15T10:00:00',
}

export const sampleComment = {
  id: 10,
  text: 'Отличная статья!',
  created_at: '2026-12-15T11:00:00',
  user: { id: 2, username: 'reader', avatar_url: '', bio: '' },
}
