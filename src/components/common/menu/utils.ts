import type { GroupOption, Option } from './types'

export const handleOnClick =
  (onClickHandler: Option['onClick']) =>
  (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    onClickHandler(event)
  }

export function isGroupOption(opt: Option | GroupOption): opt is GroupOption {
  return 'options' in opt && Array.isArray(opt.options)
}
