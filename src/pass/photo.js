// A photo from the visitor's device, made ready for the pass. Everything happens in this tab;
// nothing is uploaded.

const MAX_SIDE = 1400

async function decode(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // some browsers can show formats (SVG, HEIC) that createImageBitmap refuses
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** @returns {{ url: string, source: HTMLCanvasElement, width: number, height: number }} */
export async function loadPhoto(file) {
  const image = await decode(file)
  const w = image.naturalWidth || image.width
  const h = image.naturalHeight || image.height
  if (!w || !h) throw new Error('Empty image')

  // Redrawn small: phones deliver 12 megapixels, and metadata like GPS stays behind
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h))
  const source = document.createElement('canvas')
  source.width = Math.max(1, Math.round(w * scale))
  source.height = Math.max(1, Math.round(h * scale))
  source.getContext('2d').drawImage(image, 0, 0, source.width, source.height)
  image.close?.()

  const blob = await new Promise((resolve) => source.toBlob(resolve, 'image/webp', 0.9))
  if (!blob) throw new Error('Image could not be redrawn')
  return {
    url: URL.createObjectURL(blob),
    source,
    width: source.width,
    height: source.height,
  }
}
