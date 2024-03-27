import { load } from 'cheerio'
import fetch from 'node-fetch'

export interface OpenGraphData {
  title?: string
  description?: string
  image?: string
  imageWidth?: string
  imageHeight?: string
  url?: string
}

export async function fetchOpenGraph(url: string): Promise<OpenGraphData> {
  const response = await fetch(url)
  const html = await response.text()

  const $ = load(html)

  return {
    title: $('meta[property="og:title"]').attr('content'),
    description: $('meta[property="og:description"]').attr('content'),
    image: $('meta[property="og:image"]').attr('content'),
    imageWidth: $('meta[property="og:image:width"]').attr('content'),
    imageHeight: $('meta[property="og:image:height"]').attr('content'),
    url: $('meta[property="og:url"]').attr('content'),
  }
}
