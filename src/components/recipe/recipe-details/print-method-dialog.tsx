'use client'

import { useState } from 'react'
import { Printer } from 'lucide-react'
import { useChosenMethod } from './chosen-method'
import { MethodChoice } from './method-choice'
import { Button, Modal, ModalFooter } from '@/components/common'
import type { PrintMethodDialogProps } from './types'

/**
 * Asks which way to cook a recipe to print, starting on the one chosen on
 * the page, without changing the page's.
 */
export function PrintMethodDialog({
  recipeId,
  methods: { methods },
  defaultMethod,
  onPrint,
  onClose,
}: Readonly<PrintMethodDialogProps>) {
  const names = methods.map(({ name }) => name)
  const [chosen] = useChosenMethod(recipeId, names, defaultMethod)
  const [picked, setPicked] = useState(chosen)

  return (
    <Modal isOpen title='Which method do you want to print?' onClose={onClose}>
      <MethodChoice names={names} chosen={picked} onChoose={setPicked} />
      <ModalFooter>
        <Button variant='secondary' onClick={onClose}>
          Cancel
        </Button>
        <Button icon={Printer} onClick={() => onPrint(picked)} autoFocus>
          Print
        </Button>
      </ModalFooter>
    </Modal>
  )
}
