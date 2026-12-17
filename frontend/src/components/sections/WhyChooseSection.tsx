import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import { advantages, whyChooseContent } from "@/data/homepage";

export default function WhyChooseSection() {
  return (
    <section className="why-choose-section" id="why-vps">
      <Container>
        <div className="why-choose-section__heading">
          <SectionHeading
            eyebrow={whyChooseContent.eyebrow}
            title={whyChooseContent.title}
            description={whyChooseContent.description}
          />
        </div>

        <div className="why-choose-section__layout">
          <div className="why-choose-section__highlight">
            <span className="why-choose-section__label">
              A coordinated business approach
            </span>

            <h3>{whyChooseContent.highlightTitle}</h3>

            <p>{whyChooseContent.highlightDescription}</p>

            <span
              className="why-choose-section__decoration"
              aria-hidden="true"
            >
              VPS
            </span>
          </div>

          <div className="why-choose-section__advantages">
            {advantages.map((advantage) => (
              <article
                className="advantage-card"
                key={advantage.number}
              >
                <span className="advantage-card__number">
                  {advantage.number}
                </span>

                <div>
                  <h3>{advantage.title}</h3>
                  <p>{advantage.description}</p>
                </div>

                <span
                  className="advantage-card__accent"
                  aria-hidden="true"
                >
                  ↗
                </span>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
