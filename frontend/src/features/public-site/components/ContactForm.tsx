import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest } from '../../../shared/api/client'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'

export default function ContactForm() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setBusy(true)
    setMessage('')
    setError(false)
    const form = new FormData(formElement)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    try {
      const result = await apiRequest<{ message?: string }>('/cms/contact', {
        method: 'POST',
        body: JSON.stringify({
          fullName: value('fullName'),
          companyName: value('companyName'),
          email: value('email'),
          phone: value('phone') || undefined,
          country: value('country') || undefined,
          subject: value('subject') || 'Product sourcing enquiry',
          message: value('message'),
        }),
      }, false)
      setMessage(result.message ?? 'Thank you. Your enquiry has been sent to VPS.')
      formElement.reset()
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Your enquiry could not be sent. Please try again.')
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="site-contact-form" onSubmit={submit}>
      <label>Full name<input name="fullName" autoComplete="name" required /></label>
      <label>Company<input name="companyName" autoComplete="organization" required /></label>
      <label>Business email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Phone<input name="phone" type="tel" autoComplete="tel" /></label>
      <label>Country<input name="country" autoComplete="country-name" /></label>
      <label className="site-contact-wide">What are you looking to source?<textarea name="message" rows={4} required /></label>
      {message && <p className={error ? 'site-form-message site-form-error' : 'site-form-message'} role={error ? 'alert' : 'status'}>{message}</p>}
      <button className="site-primary site-contact-wide" disabled={busy} type="submit">
        {busy ? 'Sending enquiry…' : 'Send enquiry'} <SiteIcon name="send" size={17} />
      </button>
      <p className="site-contact-wide site-form-note">For an existing enquiry, include the RFQ number. Your details are sent to the VPS API.</p>
    </form>
  )
}
