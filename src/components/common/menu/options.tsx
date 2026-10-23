import { Fragment } from 'react'
import { handleOnClick } from './utils'
import type { OptionsProps } from './types'

export function Options({ options, indent = false }: Readonly<OptionsProps>) {
  return (
    <>
      {options.map(
        ({
          label,
          onClick,
          icon,
          divider,
          color = 'primary',
          disabled,
          className = '',
        }) => (
          <Fragment key={label}>
            {divider && <div className='border-t border-border-light' />}
            <button
              type='button'
              disabled={disabled}
              onClick={handleOnClick(onClick)}
              className={`${indent ? 'pl-4' : 'pl-2'} w-full p-2 gap-2 ${colorMap[color]} text-md flex items-center justify-between cursor-pointer hover:bg-hover focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
            >
              {label}
              {icon}
            </button>
          </Fragment>
        ),
      )}
    </>
  )
}

const colorMap = {
  primary: 'text-text-primary/80 hover:text-text-primary',
  danger: 'text-danger hover:bg-danger/10',
}
