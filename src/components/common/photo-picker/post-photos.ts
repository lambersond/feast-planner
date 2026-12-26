import { failureMessage } from '@/utils/error-message'
import type { PostedPhotos } from './types'
import type { PhotoData } from '@/schemas/photo-schema'

/**
 * Sends photos to `url` to be read, as `{ photos }`, and gives the answer's
 * body, or what to tell the person: the server's message, else `fallback`,
 * or that Feast Planner couldn't be reached. Only each photo's type and
 * data are sent.
 */
export async function postPhotos(
  url: string,
  photos: PhotoData[],
  fallback: string,
  signal?: AbortSignal,
): Promise<PostedPhotos> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        photos: photos.map(({ type, data }) => ({ type, data })),
      }),
      signal,
    })
    const body = await response.json().catch(() => ({}))
    if (response.ok) return { ok: true, body }
    return { ok: false, message: body.message ?? fallback }
  } catch (error) {
    return {
      ok: false,
      message: failureMessage(
        error,
        'Feast Planner couldn’t be reached. Check your connection.',
      ),
    }
  }
}
