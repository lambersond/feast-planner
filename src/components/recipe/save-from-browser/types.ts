import type { ImportedRecipe } from '../recipe-import'
import type { CapturedPage } from '@/utils/types'

export type Capture =
  | { status: 'reading' }
  | { status: 'none' }
  | { status: 'invalid' }
  | { status: 'ready'; page: CapturedPage }

export type Outcome =
  | { status: 'waiting' }
  | { status: 'importing' }
  | { status: 'imported'; imported: ImportedRecipe }
  | { status: 'failed'; message: string; signedOut: boolean }
