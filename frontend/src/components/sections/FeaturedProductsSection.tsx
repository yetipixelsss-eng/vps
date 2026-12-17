import Image from "next/image";
import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionHeading from "@/components/layout/SectionHeading";
import { featuredProducts } from "@/data/homepage";

export default function FeaturedProductsSection() {
  return (
    <section
      className="featured-products-section"
      id="featured-products"
    >
      <Container>
        <div className="featured-products-section__heading">
          <SectionHeading
            eyebrow="Product Possibilities"
            title="Explore products we can help bring to life."
            description="Discover illustrative examples of products across different categories. Each sourcing opportunity can be explored around your specifications and business requirements."
            align="center"
          />
        </div>

        <div className="featured-products-grid">
          {featuredProducts.map((product) => (
            <article
              className="featured-product-card"
              key={product.title}
            >
              <div className="featured-product-card__visual">
                <Image
                  src={product.image}
                  alt={product.imageAlt}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="featured-product-card__image"
                />

                <span className="featured-product-card__label">
                  {product.label}
                </span>
              </div>

              <div className="featured-product-card__content">
                <span className="featured-product-card__category">
                  {product.category}
                </span>

                <h3>{product.title}</h3>

                <p>{product.description}</p>

                <Link
                  href="/contact"
                  className="featured-product-card__link"
                  aria-label={`Enquire about ${product.title}`}
                >
                  Discuss this product
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </article>
          ))}
        </div>

        <div className="featured-products-section__footer">
          <p>
            Looking for something different? Explore more product
            possibilities with VPS.
          </p>

          <Link
            href="/products"
            className="button button--primary"
          >
            Explore All Products
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </Container>
    </section>
  );
}
