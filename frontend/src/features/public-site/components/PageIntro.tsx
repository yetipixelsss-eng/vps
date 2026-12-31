export default function PageIntro({
  title,
  description,
  image,
}: {
  title: string
  description: string
  image: string
}) {
  return (
    <section className="site-page-intro">
      <div>
        <span className="site-eyebrow">VARIANT PRODUCTS SOURCING INC.</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <img src={image} alt="" />
    </section>
  )
}
