export function optimizeProductImageUrl(source: string, width: number): string {
  try {
    const url = new URL(source)
    if (url.hostname !== 'res.cloudinary.com' || !url.pathname.includes('/image/upload/')) return source

    const path = url.pathname.split('/')
    const uploadIndex = path.indexOf('upload')
    if (uploadIndex < 0) return source

    path.splice(uploadIndex + 1, 0, `f_auto,q_auto,w_${width},c_limit`)
    url.pathname = path.join('/')
    return url.toString()
  } catch {
    return source
  }
}
