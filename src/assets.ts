export function publicAsset(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}

export function responsiveAssetSet(path: string, fullWidth: number): string {
  const extension = path.lastIndexOf('.')
  const stem = path.slice(0, extension)
  return `${publicAsset(`${stem}-400.webp`)} 400w, ${publicAsset(`${stem}-800.webp`)} 800w, ${publicAsset(path)} ${fullWidth}w`
}
