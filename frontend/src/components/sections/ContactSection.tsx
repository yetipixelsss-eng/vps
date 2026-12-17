
import Link from "next/link";
import Container from "@/components/layout/Container";

export default function ContactSection() {
  return (
    <section className="contact-section" id="contact">
      <Container>
        <div className="contact-section__content">
          <span className="contact-section__eyebrow">
            Start a Conversation
          </span>

          <h2>
            Let&apos;s discuss your next sourcing opportunity.
          </h2>

          <p>
            Whether you have a defined product requirement or are
            exploring new manufacturing possibilities, start a
            conversation with VPS about your business needs.
          </p>

          <div className="contact-section__actions">
            <Link href="/contact" className="button button--primary">
              Request a Consultation
              <span aria-hidden="true">↗</span>
            </Link>

            <Link href="/contact" className="button button--outline">
              Contact VPS
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
