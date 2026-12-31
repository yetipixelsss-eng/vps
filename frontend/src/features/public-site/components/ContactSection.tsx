import ContactForm from './ContactForm'

export default function ContactSection() {
  return (
    <section className="site-contact-section">
      <div className="site-contact-copy">
        <span className="site-eyebrow">CONTACT VPS</span>
        <h2>What are you looking to source?</h2>
        <p>Tell us what you’re buying, the quantity and where it needs to go. For an existing enquiry, include the RFQ number.</p>
        <p>Working from a drawing? Include the dimensions, material and finish in your message.</p>
      </div>
      <ContactForm />
    </section>
  )
}
