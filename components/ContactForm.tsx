'use client'

import { useRef, useState } from 'react'
import ApiService, { describeError } from '@/services/api'

interface FormValues {
  name: string
  email: string
  phone: string
  subject: string
  message: string
  website: string // honeypot
}

type FieldErrors = Partial<Record<keyof FormValues, string>>

const EMPTY: FormValues = { name: '', email: '', phone: '', subject: '', message: '', website: '' }
const MESSAGE_LIMIT = 5000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {}
  if (!values.name.trim()) errors.name = 'Please tell me your name.'
  if (!values.email.trim()) errors.email = 'Please enter your email address.'
  else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'That email address doesn’t look right.'
  if (!values.subject.trim()) errors.subject = 'Please add a subject.'
  if (!values.message.trim()) errors.message = 'Please write a message.'
  else if (values.message.length > MESSAGE_LIMIT) errors.message = `Please keep it under ${MESSAGE_LIMIT} characters.`
  return errors
}

function ErrorText({ id, children }: { id: string; children?: string }) {
  if (!children) return null
  return (
    <p id={id} className="mt-1.5 text-sm text-danger">
      {children}
    </p>
  )
}

export default function ContactForm() {
  const [values, setValues] = useState<FormValues>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const [failure, setFailure] = useState('')
  const formRef = useRef<HTMLFormElement>(null)

  const update = (field: keyof FormValues) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (status === 'sending') return

    const found = validate(values)
    setErrors(found)
    const firstInvalid = (Object.keys(found) as (keyof FormValues)[])[0]
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus()
      return
    }

    setStatus('sending')
    setFailure('')

    const response = await ApiService.createMessage({
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim() || undefined,
      subject: values.subject.trim(),
      message: values.message.trim(),
      website: values.website,
    })

    if (response.success) {
      setValues(EMPTY)
      setStatus('sent')
    } else {
      setFailure(response.status === 429 ? 'You’ve sent a lot of messages. Please try again a little later.' : describeError(response))
      setStatus('failed')
    }
  }

  if (status === 'sent') {
    return (
      <div role="status" className="border border-line bg-surface p-8 sm:p-10">
        <p className="eyebrow text-ok">Message sent</p>
        <h2 className="mt-3 font-display text-3xl text-ink">Thank you.</h2>
        <p className="mt-3 max-w-md text-muted">I’ve received your message and will get back to you as soon as I can.</p>
        <button type="button" onClick={() => setStatus('idle')} className="btn btn-secondary mt-8">
          Send another message
        </button>
      </div>
    )
  }

  const sending = status === 'sending'
  const invalid = (field: keyof FormValues) => (errors[field] ? true : undefined)
  const describedBy = (field: keyof FormValues) => (errors[field] ? `${field}-error` : undefined)

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="label">
            Name <span aria-hidden className="text-accent">*</span>
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={update('name')}
            required
            aria-invalid={invalid('name')}
            aria-describedby={describedBy('name')}
            className="input"
          />
          <ErrorText id="name-error">{errors.name}</ErrorText>
        </div>

        <div>
          <label htmlFor="email" className="label">
            Email <span aria-hidden className="text-accent">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            onChange={update('email')}
            required
            aria-invalid={invalid('email')}
            aria-describedby={describedBy('email')}
            className="input"
          />
          <ErrorText id="email-error">{errors.email}</ErrorText>
        </div>

        <div>
          <label htmlFor="phone" className="label">
            Phone <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={values.phone}
            onChange={update('phone')}
            className="input"
          />
        </div>

        <div>
          <label htmlFor="subject" className="label">
            Subject <span aria-hidden className="text-accent">*</span>
          </label>
          <input
            id="subject"
            name="subject"
            type="text"
            value={values.subject}
            onChange={update('subject')}
            required
            aria-invalid={invalid('subject')}
            aria-describedby={describedBy('subject')}
            className="input"
          />
          <ErrorText id="subject-error">{errors.subject}</ErrorText>
        </div>
      </div>

      <div>
        <label htmlFor="message" className="label">
          Message <span aria-hidden className="text-accent">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={7}
          value={values.message}
          onChange={update('message')}
          required
          aria-invalid={invalid('message')}
          aria-describedby={describedBy('message')}
          className="input"
        />
        <div className="mt-1.5 flex justify-between gap-4">
          <ErrorText id="message-error">{errors.message}</ErrorText>
          <p className={`ml-auto font-mono text-xs ${values.message.length > MESSAGE_LIMIT ? 'text-danger' : 'text-muted'}`}>
            {values.message.length}/{MESSAGE_LIMIT}
          </p>
        </div>
      </div>

      {/* Honeypot: invisible to people, tempting to bots. */}
      <div
        aria-hidden
        className="pointer-events-none opacity-0 fixed -top-[9999px] h-1px w-1px overflow-hidden"
        style={{ position: 'fixed', top: '-9999px', height: '1px', width: '1px', opacity: 0, pointerEvents: 'none' }}
      >
        <label htmlFor="website" className="sr-only">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={values.website} onChange={update('website')} />
      </div>

      {status === 'failed' && (
        <p role="alert" className="border border-l-4 border-line border-l-danger bg-surface px-4 py-3 text-sm text-ink">
          {failure}
        </p>
      )}

      <button type="submit" disabled={sending} className="btn btn-primary w-full sm:w-auto sm:min-w-44">
        {sending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  )
}
