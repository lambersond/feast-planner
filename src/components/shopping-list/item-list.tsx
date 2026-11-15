import { LIST_STYLES } from './constants'
import { ItemRow } from './item-row'
import type { ItemListProps } from './types'

// Things to buy, a row each, as they're given
export function ItemList({
  items,
  label,
  ...actions
}: Readonly<ItemListProps>) {
  return (
    <ul aria-label={label} className={LIST_STYLES}>
      {items.map(item => (
        <ItemRow key={`${item.scope} ${item.id}`} item={item} {...actions} />
      ))}
    </ul>
  )
}
