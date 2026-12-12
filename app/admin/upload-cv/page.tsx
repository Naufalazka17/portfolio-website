'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { FaArrowUpRightFromSquare, FaDownload, FaFileLines, FaTrash, FaUpload, FaXmark } from 'react-icons/fa6'
import { AdminPage, EmptyState, LoadingBlock, Notice, Spinner } from '@/components/admin/ui'
import { useConfirm, useToast } from '@/components/admin/AdminProvider'
import { clearSession, getToken } from '@/lib/auth'
import ApiService, { describeError, type ApiResponse } from '@/services/api'
import type { AssetMeta } from '@/types'

const MAX_BYTES = 4 * 1024 * 1024
const ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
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
  if (codes.includes('too-many-files')) return 'Please choose one file at a time.'
  if (codes.includes('file-too-large')) {
    return `"${rejection.file.name}" is ${formatBytes(rejection.file.size)}. The limit is 4 MB.`
  }
  if (codes.includes('file-invalid-type')) return `"${rejection.file.name}" is not a PDF, DOC or DOCX file.`
  return rejection.errors[0]?.message || 'That file cannot be used.'
}

export default function UploadCvPage() {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()

  const [cv, setCv] = useState<AssetMeta | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dropError, setDropError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const busy = uploading || deleting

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
        setCv(response.data)
        setStatus('ready')
      } else {
        setLoadError(describeError(response))
        setStatus('error')
      }
    },
    [expireSession]
  )

  const load = useCallback(async () => applyLoad(await ApiService.getCV()), [applyLoad])

  useEffect(() => {
    let active = true
    ApiService.getCV().then((response) => {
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
    setDropError('')
    if (accepted[0]) setFile(accepted[0])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPT,
    maxSize: MAX_BYTES,
    multiple: false,
    disabled: busy,
  })

  const upload = async () => {
    if (!file || busy) return
    const token = getToken()
    if (!token) {
      expireSession()
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('cv', file)
      const response = await ApiService.uploadCV(formData, token)
      if (response.status === 401) {
        expireSession()
        return
      }
      if (!response.success) {
        toast.error(describeError(response))
        return
      }
      toast.success('CV uploaded. The public site now serves this file.')
      setFile(null)
      setDropError('')
      await load()
    } finally {
      setUploading(false)
    }
  }

  const remove = async () => {
    if (!cv || busy) return
    const confirmed = await confirm({
      title: 'Delete your CV?',
      message: 'Visitors will no longer be able to download it until you upload a new one.',
      confirmLabel: 'Delete CV',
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
      const response = await ApiService.deleteCV(token)
      if (response.status === 401) {
        expireSession()
        return
      }
      // 404 means it is already gone, which is the state the user wanted.
      if (!response.success && response.status !== 404) {
        toast.error(describeError(response))
        return
      }
      toast.success('CV deleted.')
      await load()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AdminPage
      title="Résumé / CV"
      description="The file visitors get when they press “Download CV” on your site."
      width="max-w-3xl"
    >
      {status === 'loading' && <LoadingBlock label="Loading your CV…" />}

      {status === 'error' && (
        <div className="space-y-4">
          <Notice kind="error" title="Could not load your CV">
            {loadError}
          </Notice>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && (
        <div className="space-y-12">
          <section aria-labelledby="current-cv" className="rise">
            <p className="eyebrow">Currently live</p>
            <h2 id="current-cv" className="sr-only">
              Current CV
            </h2>

            {cv ? (
              <div className="mt-3 border-y border-line py-6">
                <div className="flex items-start gap-4">
                  <FaFileLines aria-hidden className="mt-1 shrink-0 text-3xl text-accent" />
                  <div className="min-w-0">
                    <p className="font-display text-xl break-words text-ink sm:text-2xl">{cv.name}</p>
                    <p className="mt-1 text-sm text-muted">
                      {formatBytes(cv.size)} · Uploaded {formatDate(cv.uploadedAt)}
                    </p>
                  </div>
                </div>
                <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <a
                    href={`${cv.url}&inline=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary"
                  >
                    <FaArrowUpRightFromSquare aria-hidden className="text-xs" />
                    Preview
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <a href={cv.url} download className="btn btn-secondary">
                    <FaDownload aria-hidden className="text-xs" />
                    Download
                  </a>
                  <button type="button" className="btn btn-danger sm:ml-auto" onClick={remove} disabled={busy}>
                    {deleting ? <InlineSpinner /> : <FaTrash aria-hidden className="text-xs" />}
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <EmptyState title="No CV uploaded yet">
                  Upload a PDF below and the download button on your site will start working.
                </EmptyState>
              </div>
            )}
          </section>

          <section aria-labelledby="upload-cv" className="rise" style={{ '--i': 1 } as React.CSSProperties}>
            <p className="eyebrow">{cv ? 'Replace' : 'Upload'}</p>
            <h2 id="upload-cv" className="mt-1 font-display text-2xl text-ink">
              {cv ? 'Upload a new version' : 'Upload your CV'}
            </h2>
            {cv && (
              <p className="mt-2 text-sm text-muted">
                Uploading replaces the current CV. Only one file is kept.
              </p>
            )}

            <div
              {...getRootProps({
                'aria-describedby': 'cv-dropzone-hint',
                className: `mt-5 flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed px-5 py-8 text-center transition-colors ${
                  isDragActive ? 'border-accent bg-accent/5' : 'border-ink/30 hover:border-ink'
                } ${busy ? 'cursor-not-allowed opacity-60' : ''}`,
              })}
            >
              <input {...getInputProps({ 'aria-label': 'Choose a CV file' })} />
              <FaUpload aria-hidden className="text-2xl text-muted" />
              <p className="text-base text-ink">
                {isDragActive ? 'Drop the file here' : 'Drag a file here, or tap to browse'}
              </p>
              <p id="cv-dropzone-hint" className="text-xs text-muted">
                PDF, DOC or DOCX · up to 4 MB
              </p>
            </div>

            {dropError && (
              <p role="alert" className="mt-3 text-sm break-words text-danger">
                {dropError}
              </p>
            )}

            {file && (
              <div className="mt-4 flex items-center gap-3 rounded-sm border border-line bg-surface px-4 py-2">
                <FaFileLines aria-hidden className="shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{file.name}</p>
                  <p className="text-xs text-muted">{formatBytes(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  disabled={busy}
                  aria-label={`Remove ${file.name}`}
                  className="-mr-2 grid size-11 shrink-0 place-items-center text-muted hover:text-ink disabled:opacity-50"
                >
                  <FaXmark aria-hidden />
                </button>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button type="button" className="btn btn-primary" onClick={upload} disabled={!file || busy}>
                {uploading ? <InlineSpinner /> : <FaUpload aria-hidden className="text-xs" />}
                {uploading ? 'Uploading…' : 'Upload CV'}
              </button>
            </div>
          </section>
        </div>
      )}
    </AdminPage>
  )
}
