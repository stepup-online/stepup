import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: 'https://stepup-online.net/',
      priority: 1,
    },
    {
      url: 'https://stepup-online.net/blog/how-to-create-gst-invoice',
      priority: 0.8,
    },
    {
      url: 'https://stepup-online.net/blog/gst-invoice-format-india',
      priority: 0.8,
    },
  ]
}
