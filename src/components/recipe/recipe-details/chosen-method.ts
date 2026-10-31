'use client'

import { useSyncExternalStore } from 'react'

// The way to cook each recipe chosen on this device, by its method's name,
// remembered in this browser. One storage refused to keep, as in a private
// window, is kept here instead, for this visit.
const KEY_PREFIX = 'feast-planner:method:'
const unsaved = new Map<number, string>()
const listeners = new Set<VoidFunction>()

function subscribe(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// The name of the method remembered for a recipe, or '' for none
function readMethod(recipeId: number) {
  const kept = unsaved.get(recipeId)
  if (kept !== undefined) return kept
  try {
    return localStorage.getItem(`${KEY_PREFIX}${recipeId}`) ?? ''
  } catch {
    return ''
  }
}

function chooseMethod(recipeId: number, name: string) {
  try {
    localStorage.setItem(`${KEY_PREFIX}${recipeId}`, name)
    unsaved.delete(recipeId)
  } catch {
    unsaved.set(recipeId, name)
  }
  for (const listener of listeners) listener()
}

// The server can't know what this browser remembers, so its page has the
// recipe's default, and the one remembered takes its place once it's here
const ON_SERVER = () => ''

/**
 * The method chosen for a recipe on this device, and a way to choose
 * another, which every part of the page showing it follows. It's the
 * default until one is chosen, and when the one remembered is no longer
 * one of the recipe's methods, as after the recipe's been changed.
 */
export function useChosenMethod(
  recipeId: number,
  names: readonly string[],
  defaultMethod: string,
) {
  const remembered = useSyncExternalStore(
    subscribe,
    () => readMethod(recipeId),
    ON_SERVER,
  )
  const chosen = names.includes(remembered) ? remembered : defaultMethod

  return [chosen, (name: string) => chooseMethod(recipeId, name)] as const
}
