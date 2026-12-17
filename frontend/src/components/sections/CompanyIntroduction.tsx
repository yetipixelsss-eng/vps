import Image from "next/image";
import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import { companyContent } from "@/data/homepage";

export default function CompanyIntroduction() {
  return (
    <section className="company-section">
      <Container className="company-section__inner">
        <div className="company-section__visual">
          <Image
            src={companyContent.image}
            alt={companyContent.imageAlt}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 48vw"
            className="company-section__image"
          />
        </div>

        <div className="company-section__content">
          <SectionHeading
            eyebrow={companyContent.eyebrow}
            title={companyContent.title}
          />

          <div className="company-section__paragraphs">
            {companyContent.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <span className="company-section__signature">
            Your sourcing journey, thoughtfully coordinated.
          </span>
        </div>
      </Container>
    </section>
  );
}
