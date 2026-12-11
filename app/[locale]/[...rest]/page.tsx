// Any unknown address inside a language shows that language's 404 page.
import { notFound } from 'next/navigation'

export default function CatchAll() {
  notFound()
}
