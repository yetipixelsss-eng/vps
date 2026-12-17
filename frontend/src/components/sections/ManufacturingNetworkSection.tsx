import Image from "next/image";
import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import { manufacturingNetworkContent } from "@/data/homepage";

export default function ManufacturingNetworkSection() {
  return (
    <section
      className="manufacturing-section"
      id="manufacturing-network"
    >
      <Container>
        <div className="manufacturing-section__layout">
          <div className="manufacturing-section__visual">
            <Image
              src={manufacturingNetworkContent.image}
              alt={manufacturingNetworkContent.imageAlt}
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 50vw"
              className="manufacturing-section__image"
            />

            <div className="manufacturing-section__caption">
              {manufacturingNetworkContent.imageCaption}
            </div>
          </div>

          <div className="manufacturing-section__content">
            <SectionHeading
              eyebrow={manufacturingNetworkContent.eyebrow}
              title={manufacturingNetworkContent.title}
            />

            <div className="manufacturing-section__description">
              <p>{manufacturingNetworkContent.description}</p>
              <p>{manufacturingNetworkContent.secondaryDescription}</p>
            </div>

            <Link
              href="/contact"
              className="button button--primary manufacturing-section__cta"
            >
              {manufacturingNetworkContent.ctaText}
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
