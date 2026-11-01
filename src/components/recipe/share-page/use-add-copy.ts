import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDataApis } from '@/hooks/use-recipes'
import { errorMessage } from '@/utils/error-message'
import { addSharedCopy } from '@/utils/share-api'

/**
 * Adding a copy of the recipe a share link gives to the person's recipes,
 * then going to it. Their library loads again with it, to plan with it.
 */
export function useAddCopy(token: string) {
  const router = useRouter()
  const { refreshRecipes } = useDataApis()
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState<string>()

  const add = async () => {
    setAdding(true)
    setProblem(undefined)
    try {
      const id = await addSharedCopy(token)
      refreshRecipes()
      // Still adding until the copy's page is open
      router.push(`/recipes/${id}`)
    } catch (error) {
      setProblem(errorMessage(error, 'The recipe couldn’t be added.'))
      setAdding(false)
    }
  }

  return { adding, problem, add }
}
