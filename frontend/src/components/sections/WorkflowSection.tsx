import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import { workflowContent, workflowSteps } from "@/data/homepage";

export default function WorkflowSection() {
  return (
    <section className="workflow-section" id="how-it-works">
      <Container>
        <div className="workflow-section__heading">
          <SectionHeading
            eyebrow={workflowContent.eyebrow}
            title={workflowContent.title}
            description={workflowContent.description}
          />
        </div>

        <div className="workflow-grid">
          {workflowSteps.map((step) => (
            <article className="workflow-step" key={step.number}>
              <span className="workflow-step__number">
                {step.number}
              </span>

              <div className="workflow-step__content">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
