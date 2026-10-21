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
      className="block w-[76px] transition duration-300 hover:rotate-12 hover:scale-105 xl:w-[96px]"
    >
      <img src={postButton} alt="" className="h-auto w-full" />
    </Link>
  )
}
