import { Capacitor } from '@capacitor/core'

// Saving a generated file differs by platform:
//  • Web / Electron: the classic hidden <a download> click works.
//  • Android/iOS (Capacitor WebView): that trick does nothing, so we write the
//    file with the Filesystem plugin and open the native share/save sheet.

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onloadend = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

function webDownload(filename: string, content: string | Blob, mime: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

async function nativeSave(filename: string, content: string | Blob) {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
  const { Share } = await import('@capacitor/share')

  const isText = typeof content === 'string'
  await Filesystem.writeFile({
    path: filename,
    data: isText ? (content as string) : await blobToBase64(content as Blob),
    directory: Directory.Cache,
    ...(isText ? { encoding: Encoding.UTF8 } : {}),
  })
  const { uri } = await Filesystem.getUri({
    path: filename,
    directory: Directory.Cache,
  })
  await Share.share({ title: filename, url: uri, dialogTitle: 'Save or share' })
}

/** Save/export a generated file, using the right mechanism for the platform. */
export async function saveFile(
  filename: string,
  content: string | Blob,
  mime: string,
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await nativeSave(filename, content)
  } else {
    webDownload(filename, content, mime)
  }
}
