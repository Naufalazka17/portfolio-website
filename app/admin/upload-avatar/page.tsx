'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cropper, { type Area, type Point } from 'react-easy-crop'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { FaImage, FaTrash, FaUpload } from 'react-icons/fa6'
import { AdminPage, LoadingBlock, Notice, Spinner } from '@/components/admin/ui'
import { useConfirm, useToast } from '@/components/admin/AdminProvider'
import { clearSession, getToken } from '@/lib/auth'
import ApiService, { describeError, type ApiResponse } from '@/services/api'
import type { AssetMeta } from '@/types'

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
// Photos are re-encoded to 800x1000 in the browser, so the source file may be bigger than the upload limit.
const MAX_SOURCE_BYTES = 20 * 1024 * 1024
const ASPECT = 4 / 5
const OUTPUT_WIDTH = 800
const OUTPUT_HEIGHT = 1000
const OUTPUT_QUALITY = 0.9

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'image/svg+xml': ['.svg'],
}

interface Source {
  file: File
  url: string
  /** `crop` re-encodes the photo; `original` uploads the file untouched (GIF and SVG). */
  mode: 'crop' | 'original'
}

/** Decorative spinner for buttons (the button text already says what is happening). */
function InlineSpinner() {
  return (
    <span aria-hidden className="inline-flex">
      <Spinner className="h-4 w-4" />
    </span>
  )
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return 'Unknown date'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function describeRejection(rejection: FileRejection): string {
  const codes = rejection.errors.map((error) => error.code)
  if (codes.includes('too-many-files')) return 'Please choose one image at a time.'
  if (codes.includes('file-too-large')) {
    return `"${rejection.file.name}" is ${formatBytes(rejection.file.size)}. Please pick an image under 20 MB.`
  }
  if (codes.includes('file-invalid-type')) return `"${rejection.file.name}" is not a JPG, PNG, WEBP, GIF or SVG image.`
  return rejection.errors[0]?.message || 'That file cannot be used.'
}

function isAsIs(file: File): boolean {
  return /^image\/(gif|svg\+xml)$/.test(file.type) || /\.(gif|svg)$/i.test(file.name)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('This image could not be read. Try a different file.'))
    image.src = url
  })
}

async function renderCrop(url: string, area: Area): Promise<File> {
  const image = await loadImage(url)
  const canvas = document.createElement('canvas')
  canvas.width = OUTPUT_WIDTH
  canvas.height = OUTPUT_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Your browser cannot process images.')

  // JPEG has no transparency; flatten transparent PNG/WEBP onto white.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', OUTPUT_QUALITY))
  if (!blob) throw new Error('Could not prepare the cropped photo.')
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error('The cropped photo is larger than 4 MB. Try a different image.')
  // The API checks the extension as well as the MIME type, so the name must end in .jpg.
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' })
}

export default function UploadAvatarPage() {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()

  const [avatar, setAvatar] = useState<AssetMeta | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [imageFailed, setImageFailed] = useState(false)

  const [source, setSource] = useState<Source | null>(null)
  const [dropError, setDropError] = useState('')
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedPixels, setCroppedPixels] = useState<Area | null>(null)

  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const busy = uploading || deleting

  const previewUrl = source?.url ?? null
  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const expireSession = useCallback(() => {
    clearSession()
    router.replace('/login')
  }, [router])

  const applyLoad = useCallback(
    (response: ApiResponse<AssetMeta>) => {
      if (response.status === 401) {
        expireSession()
        return
      }
      if (response.success) {
        setAvatar(response.data)
        setImageFailed(false)
        setStatus('ready')
      } else {
        setLoadError(describeError(response))
        setStatus('error')
      }
    },
    [expireSession]
  )

  const load = useCallback(async () => applyLoad(await ApiService.getAvatar()), [applyLoad])

  useEffect(() => {
    let active = true
    ApiService.getAvatar().then((response) => {
      if (active) applyLoad(response)
    })
    return () => {
      active = false
    }
  }, [applyLoad])

  const retry = () => {
    setStatus('loading')
    void load()
  }

  const onDrop = useCallback((accepted: File[], rejections: FileRejection[]) => {
    if (rejections.length > 0) {
      setDropError(describeRejection(rejections[0]))
      return
    }
    const file = accepted[0]
    if (!file) return

    const asIs = isAsIs(file)
    if (asIs && file.size > MAX_UPLOAD_BYTES) {
      setDropError(
        `"${file.name}" is ${formatBytes(file.size)}. GIF and SVG files are uploaded as they are, so they must be under 4 MB.`
      )
      return
    }

    setDropError('')
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedPixels(null)
    setSource({ file, url: URL.createObjectURL(file), mode: asIs ? 'original' : 'crop' })
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPT,
    maxSize: MAX_SOURCE_BYTES,
    multiple: false,
    disabled: busy,
  })

  const cancel = () => {
    setSource(null)
    setDropError('')
  }

  const upload = async () => {
    if (!source || busy) return
    if (source.mode === 'crop' && !croppedPixels) return
    const token = getToken()
    if (!token) {
      expireSession()
      return
    }

    setUploading(true)
    try {
      let file = source.file
      if (source.mode === 'crop' && croppedPixels) {
        try {
          file = await renderCrop(source.url, croppedPixels)
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Could not prepare the photo.')
          return
        }
      }

      const formData = new FormData()
      formData.append('avatar', file)
      const response = await ApiService.uploadAvatar(formData, token)
      if (response.status === 401) {
        expireSession()
        return
      }
      if (!response.success) {
        toast.error(describeError(response))
        return
      }
      toast.success('Profile photo updated.')
      setSource(null)
      await load()
    } finally {
      setUploading(false)
    }
  }

  const remove = async () => {
    if (!avatar || busy) return
    const confirmed = await confirm({
      title: 'Delete your profile photo?',
      message: 'The hero section will show a placeholder until you upload a new photo.',
      confirmLabel: 'Delete photo',
      danger: true,
    })
    if (!confirmed) return

    const token = getToken()
    if (!token) {
      expireSession()
      return
    }

    setDeleting(true)
    try {
      const response = await ApiService.deleteAvatar(token)
      if (response.status === 401) {
        expireSession()
        return
      }
      // 404 means it is already gone, which is the state the user wanted.
      if (!response.success && response.status !== 404) {
        toast.error(describeError(response))
        return
      }
      toast.success('Profile photo deleted.')
      await load()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AdminPage
      title="Profile photo"
      description="Shown as a portrait next to your introduction on the home page."
      width="max-w-4xl"
    >
      {status === 'loading' && <LoadingBlock label="Loading your photo…" />}

      {status === 'error' && (
        <div className="space-y-4">
          <Notice kind="error" title="Could not load your profile photo">
            {loadError}
          </Notice>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && (
        <div className="grid gap-10 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-12">
          <section aria-labelledby="current-photo" className="rise min-w-0">
            <p className="eyebrow">Currently live</p>
            <h2 id="current-photo" className="sr-only">
              Current photo
            </h2>

            <div className="mx-auto mt-3 aspect-[4/5] w-48 overflow-hidden rounded-sm border border-line bg-surface md:w-full">
              {avatar && !imageFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatar.url}
                  alt="Your current profile photo"
                  className="h-full w-full object-cover"
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-muted">
                  <FaImage aria-hidden className="text-3xl" />
                  <p className="text-sm">{avatar ? 'The image could not be displayed' : 'No photo yet'}</p>
                </div>
              )}
            </div>

            {avatar && (
              <div className="mt-4 text-center md:text-left">
                <p className="text-sm break-words text-ink">{avatar.name}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {formatBytes(avatar.size)} · {formatDate(avatar.uploadedAt)}
                </p>
                <button type="button" className="btn btn-danger mt-3" onClick={remove} disabled={busy}>
                  {deleting ? <InlineSpinner /> : <FaTrash aria-hidden />}
                  Delete photo
                </button>
              </div>
            )}
          </section>

          <section aria-labelledby="new-photo" className="rise min-w-0" style={{ '--i': 1 } as React.CSSProperties}>
            <p className="eyebrow">{avatar ? 'Replace' : 'Upload'}</p>
            <h2 id="new-photo" className="mt-1 font-display text-2xl text-ink">
              {source ? (source.mode === 'crop' ? 'Frame your photo' : 'Check your image') : avatar ? 'Choose a new photo' : 'Choose a photo'}
            </h2>

            {!source && (
              <>
                <div
                  {...getRootProps({
                    'aria-describedby': 'avatar-dropzone-hint',
                    className: `mt-5 flex min-h-56 cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed px-5 py-8 text-center transition-colors ${
                      isDragActive ? 'border-accent bg-accent/5' : 'border-ink/30 hover:border-ink'
                    } ${busy ? 'cursor-not-allowed opacity-60' : ''}`,
                  })}
                >
                  <input {...getInputProps({ 'aria-label': 'Choose a profile photo' })} />
                  <FaUpload aria-hidden className="text-2xl text-muted" />
                  <p className="text-base text-ink">
                    {isDragActive ? 'Drop the image here' : 'Drag an image here, or tap to browse'}
                  </p>
                  <p id="avatar-dropzone-hint" className="max-w-xs text-xs text-muted">
                    JPG, PNG, WEBP, GIF or SVG. You can crop and zoom photos next. GIF and SVG are uploaded as they
                    are (up to 4 MB).
                  </p>
                </div>
                {dropError && (
                  <p role="alert" className="mt-3 text-sm break-words text-danger">
                    {dropError}
                  </p>
                )}
              </>
            )}

            {source?.mode === 'crop' && (
              <div className="mt-5">
                <div className="relative aspect-square max-h-[75svh] w-full max-w-md overflow-hidden rounded-sm border border-line bg-ink/10">
                  <Cropper
                    image={source.url}
                    crop={crop}
                    zoom={zoom}
                    aspect={ASPECT}
                    minZoom={1}
                    maxZoom={4}
                    showGrid
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={(_, pixels) => setCroppedPixels(pixels)}
                  />
                </div>
                <p className="mt-2 text-xs text-muted">Drag to move, pinch or use the slider to zoom.</p>

                <div className="mt-4 max-w-md">
                  <label htmlFor="avatar-zoom" className="label">
                    Zoom
                  </label>
                  <input
                    id="avatar-zoom"
                    type="range"
                    min={1}
                    max={4}
                    step={0.01}
                    value={zoom}
                    disabled={busy}
                    onChange={(event) => setZoom(Number(event.target.value))}
                    aria-valuetext={`${Math.round(zoom * 100)}%`}
                    className="block h-11 w-full cursor-pointer accent-accent disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>
              </div>
            )}

            {source?.mode === 'original' && (
              <div className="mt-5 max-w-md space-y-4">
                <div className="aspect-[4/5] w-48 overflow-hidden rounded-sm border border-line bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={source.url} alt="Preview of the selected image" className="h-full w-full object-cover" />
                </div>
                <Notice kind="info">
                  {source.file.type === 'image/svg+xml' ? 'SVG' : 'GIF'} files are uploaded as they are, without
                  cropping. The site fits them into the 4:5 frame automatically, so keep the subject centred.
                </Notice>
                <p className="text-xs break-words text-muted">
                  {source.file.name} · {formatBytes(source.file.size)}
                </p>
              </div>
            )}

            {source && (
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={upload}
                  disabled={busy || (source.mode === 'crop' && !croppedPixels)}
                >
                  {uploading ? <InlineSpinner /> : <FaUpload aria-hidden className="text-xs" />}
                  {uploading ? 'Uploading…' : 'Upload photo'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={cancel} disabled={busy}>
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </AdminPage>
  )
}
