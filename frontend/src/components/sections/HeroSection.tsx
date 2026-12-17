import Image from "next/image";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { heroContent } from "@/data/homepage";

export default function HeroSection() {
  return (
    <section className="hero-section">
      <Container className="hero-section__inner">
        <div className="hero-section__content">
          <span className="hero-section__eyebrow">
            {heroContent.eyebrow}
          </span>

          <h1>{heroContent.title}</h1>

          <p>{heroContent.description}</p>

          <div className="hero-section__actions">
            <Link href="#featured-products" className="button button--primary">
              Explore Our Products
            </Link>

            <Link href="#contact" className="button button--outline">
              Start a Sourcing Project
            </Link>
          </div>
        </div>

        <div className="hero-section__visual">
          <Image
            src={heroContent.image}
            alt={heroContent.imageAlt}
            fill
            priority
            unoptimized
            sizes="(max-width: 900px) 100vw, 55vw"
            className="hero-section__image"
          />

          <span className="hero-section__image-caption">
            Sourcing ideas. Manufacturing possibilities.
          </span>
        </div>
      </Container>
    </section>
  );
}
