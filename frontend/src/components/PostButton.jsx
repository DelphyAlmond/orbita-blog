import { Link } from 'react-router-dom'
import postButton from '../assets/figma/post-button.svg'
import postButtonDark from '../assets/figma/post-button-dark.svg'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

export default function PostButton() {
  const { user } = useAuth()
  const { theme } = useTheme()
  const target = user?.role === 'author' ? '/admin/new' : '/login'
  return (
    <Link
      to={target}
      aria-label="Создать публикацию"
      title="Создать публикацию"
      className="block w-[72px] transition duration-300 hover:rotate-12 hover:scale-105 lg:w-[84px]"
    >
      <img src={theme === 'dark' ? postButtonDark : postButton} alt="" className="h-auto w-full" />
    </Link>
  )
}
