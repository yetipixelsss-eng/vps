import Link from "next/link";
import Container from "@/components/layout/Container";

export default function CustomSourcingSection() {
  return (
    <section
      className="custom-sourcing-section"
      id="custom-sourcing"
    >
      <Container>
        <div className="custom-sourcing-section__content">
          <span className="custom-sourcing-section__eyebrow">
            Beyond Standard Products
          </span>

          <h2>
            Have a specific product in mind?
            <span> Let&apos;s explore the possibilities.</span>
          </h2>

          <p>
            From custom product development to specialized sourcing
            requirements, VPS works around your specifications,
            objectives and production needs.
          </p>

          <Link
            href="/contact"
            className="button button--secondary custom-sourcing-section__cta"
          >
            Discuss Your Sourcing Needs
            <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <div
          className="custom-sourcing-section__decoration"
          aria-hidden="true"
        >
          VPS
        </div>
      </Container>
    </section>
  );
}
