const MAX_SOURCE_SIZE_BYTES = 30 * 1024 * 1024
const MAX_IMAGE_DIMENSION = 2000
const MAX_COMPRESSED_SIZE_BYTES = 15 * 1024 * 1024

export async function compressProductImage(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP product image.')
  }
  if (file.size > MAX_SOURCE_SIZE_BYTES) {
    throw new Error('The selected image is too large to process (maximum 30 MB).')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('The selected file could not be decoded as an image.')
  }

  try {
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))

    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image compression is not available in this browser.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => result
          ? resolve(result)
          : reject(new Error('The selected image could not be compressed.')),
        'image/webp',
        0.82,
      )
    })
    if (blob.size > MAX_COMPRESSED_SIZE_BYTES) {
      throw new Error('The compressed image is still larger than the 15 MB upload limit.')
    }

    const filename = file.name.replace(/\.[^.]+$/, '') || 'product-image'
    return new File([blob], `${filename}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    })
  } finally {
    bitmap.close()
  }
}
