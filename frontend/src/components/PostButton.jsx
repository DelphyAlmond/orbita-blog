import { Link } from 'react-router-dom'
import postButton from '../assets/figma/post-button.svg'
import { useAuth } from '../context/AuthContext'

export default function PostButton() {
  const { user } = useAuth()
  const target = user?.role === 'author' ? '/admin/new' : '/login'
  return (
    <Link
      to={target}
      aria-label="Создать публикацию"
      title="Создать публикацию"
      className="block w-[72px] transition duration-300 hover:rotate-12 hover:scale-105 min-[1440px]:w-[84px]"
    >
      <img src={postButton} alt="" className="h-auto w-full" />
    </Link>
  )
}
