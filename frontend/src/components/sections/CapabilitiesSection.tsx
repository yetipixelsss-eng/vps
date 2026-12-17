import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import Card from "@/components/layout/Card";
import { capabilities } from "@/data/homepage";

export default function CapabilitiesSection() {
  return (
    <section className="capabilities-section">
      <Container>
        <div className="capabilities-section__heading">
          <SectionHeading
            eyebrow="What We Do"
            title="Sourcing solutions built around your business."
            description="Explore the different ways VPS can help coordinate your product sourcing and manufacturing requirements."
          />
        </div>

        <div className="capabilities-grid">
          {capabilities.map((capability) => (
            <Card key={capability.number} className="capability-card">
              <span className="capability-card__number">
                {capability.number}
              </span>

              <h3>{capability.title}</h3>

              <p>{capability.description}</p>

              <span className="capability-card__accent" aria-hidden="true">
                ↗
              </span>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
