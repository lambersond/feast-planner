import { NextResponse, type NextRequest } from 'next/server'
import { fetchOpenGraph } from '@/utils/fetch-open-graph'

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url')

  if (url) {
    const response = await fetchOpenGraph(url)
    return new NextResponse(JSON.stringify(response))
  } else {
    return new NextResponse(undefined, { status: 400 })
  }
}
