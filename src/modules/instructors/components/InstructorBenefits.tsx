const benefits = [
  { icon: "⌖", title: "Зручний пошук", text: "Обирай місто, район і формат занять під себе." },
  { icon: "↔", title: "Порівнюй умови", text: "Дивись вартість, тривалість і автомобіль до знайомства." },
  { icon: "▤", title: "Детальні профілі", text: "Знайомся з досвідом і підходом інструктора до навчання." },
  { icon: "↗", title: "Напряму", text: "Зв’язуйся з інструктором без посередників." }
];

export function InstructorBenefits() {
  return (
    <section className="ins-benefits" aria-labelledby="ins-benefits-title">
      <div className="ins-section-heading">
        <div><p className="ins-eyebrow">Навчайся на своїх умовах</p><h2 id="ins-benefits-title">Знайти комфортний формат простіше</h2></div>
      </div>
      <div className="ins-benefits-grid">
        {benefits.map((benefit) => (
          <article className="ins-benefit-card" key={benefit.title}>
            <span className="ins-benefit-icon" aria-hidden="true">{benefit.icon}</span>
            <h3>{benefit.title}</h3>
            <p>{benefit.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
