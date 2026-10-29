import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2,
} from 'lucide-react'
import { uploadImage } from '../api/endpoints'

const buttonClass =
  'grid h-9 w-9 place-items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40'

export default function Editor({ initialContent = '', onChange, onError }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: 'Начните писать статью…' }),
    ],
    content: initialContent,
    onUpdate: ({ editor: instance }) => onChange?.(instance.getHTML()),
  })

  if (!editor) return null

  const setLink = () => {
    const previous = editor.getAttributes('link').href
    const url = window.prompt('Ссылка (URL)', previous || 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
    }
  }

  const addImage = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const data = await uploadImage(file)
      editor.chain().focus().setImage({ src: data.url, alt: data.filename }).run()
    } catch (error) {
      onError?.(error)
    }
  }

  const item = (active, label, onClick, icon, disabled = false) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`${buttonClass} ${
        active
          ? 'bg-orbita-blue text-orbita-lime'
          : 'bg-[var(--surface-soft)] text-[var(--ink)] hover:bg-orbita-lime hover:text-orbita-blue'
      }`}
    >
      {icon}
    </button>
  )

  return (
    <div className="overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
        {item(
          editor.isActive('bold'),
          'Жирный',
          () => editor.chain().focus().toggleBold().run(),
          <Bold size={16} />
        )}
        {item(
          editor.isActive('italic'),
          'Курсив',
          () => editor.chain().focus().toggleItalic().run(),
          <Italic size={16} />
        )}
        {item(
          editor.isActive('heading', { level: 2 }),
          'Заголовок 2',
          () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
          <Heading2 size={16} />
        )}
        {item(
          editor.isActive('heading', { level: 3 }),
          'Заголовок 3',
          () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
          <Heading3 size={16} />
        )}
        {item(
          editor.isActive('bulletList'),
          'Список',
          () => editor.chain().focus().toggleBulletList().run(),
          <List size={16} />
        )}
        {item(
          editor.isActive('orderedList'),
          'Нумерованный список',
          () => editor.chain().focus().toggleOrderedList().run(),
          <ListOrdered size={16} />
        )}
        {item(
          editor.isActive('blockquote'),
          'Цитата',
          () => editor.chain().focus().toggleBlockquote().run(),
          <Quote size={16} />
        )}
        {item(editor.isActive('link'), 'Ссылка', setLink, <Link2 size={16} />)}
        <label
          className={`${buttonClass} cursor-pointer bg-[var(--surface-soft)] text-[var(--ink)] hover:bg-orbita-lime hover:text-orbita-blue`}
          title="Вставить изображение"
        >
          <ImagePlus size={16} />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Загрузить изображение"
            onChange={addImage}
          />
        </label>
        <span className="mx-1 h-5 w-px bg-[var(--line)]" />
        {item(
          false,
          'Отменить',
          () => editor.chain().focus().undo().run(),
          <Undo2 size={16} />,
          !editor.can().undo()
        )}
        {item(
          false,
          'Повторить',
          () => editor.chain().focus().redo().run(),
          <Redo2 size={16} />,
          !editor.can().redo()
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
