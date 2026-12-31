import { Heart, Prohibit } from '@phosphor-icons/react'
import { useMessages } from '../lib/i18n/use-messages'
import { Tag } from './ui'

export function TasteMark({
  value,
}: {
  value: 'favorite' | 'disliked' | null
}) {
  const t = useMessages()
  if (!value) return null
  return value === 'favorite' ? (
    <Tag tone="accent">
      <Heart weight="fill" size={12} role="img" aria-label={t.taste.favorite} />
    </Tag>
  ) : (
    <Tag tone="warn">
      <Prohibit
        weight="bold"
        size={12}
        role="img"
        aria-label={t.taste.disliked}
      />
    </Tag>
  )
}
