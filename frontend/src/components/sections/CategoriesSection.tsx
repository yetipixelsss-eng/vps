import Image from "next/image";
import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import { productCategories } from "@/data/homepage";

export default function CategoriesSection() {
  return (
    <section className="categories-section" id="featured-products">
      <Container>
        <div className="categories-section__heading">
          <SectionHeading
            eyebrow="Explore Categories"
            title="Product possibilities across industries."
            description="Explore product categories and discover potential sourcing and manufacturing opportunities for your business."
          />
        </div>

        <div className="categories-grid">
          {productCategories.map((category) => (
            <article className="category-card" key={category.title}>
              <div className="category-card__visual">
                <Image
                  src={category.image}
                  alt={category.imageAlt}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="category-card__image"
                />
              </div>

              <div className="category-card__content">
                <h3>{category.title}</h3>
                <p>{category.description}</p>

                <Link
                  href="/contact"
                  className="category-card__link"
                  aria-label={`Enquire about ${category.title}`}
                >
                  Explore category <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
