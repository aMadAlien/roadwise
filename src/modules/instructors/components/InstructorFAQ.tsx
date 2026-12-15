const questions = [
  { question: "Як знайти інструктора?", answer: "Вкажи місто, категорію та коробку передач у пошуку або скористайся фільтрами каталогу. Порівняй умови й відкрий профіль, який підходить." },
  { question: "Як зв’язатися з інструктором?", answer: "У профілі доступні контактні кнопки, якщо інструктор їх додав. Можна зателефонувати або перейти до Telegram чи Viber." },
  { question: "Чи можна обрати автомобіль з автоматичною коробкою?", answer: "Так. Обери «Автомат» у полі коробки передач, щоб побачити відповідні анкети." },
  { question: "Як додати свій профіль?", answer: "Натисни «Додати свій профіль» і заповни анкету. Зараз форма працює як попередній перегляд — надсилання на сервер ще не підключене." },
  { question: "Чи безкоштовне розміщення?", answer: "Базове розміщення профілю передбачається безкоштовним. Умови просування, якщо вони з’являться, будуть окремо й прозоро позначені." }
];

export function InstructorFAQ() {
  return (
    <section className="ins-faq" aria-labelledby="ins-faq-title">
      <div className="ins-section-heading"><div><p className="ins-eyebrow">Коротко про головне</p><h2 id="ins-faq-title">Поширені запитання</h2></div></div>
      <div className="ins-faq-list">
        {questions.map(({ question, answer }) => (
          <details className="ins-faq-item" key={question}>
            <summary>{question}<span aria-hidden="true">+</span></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
