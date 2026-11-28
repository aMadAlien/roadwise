import { RANDOM_TEST_CATEGORIES } from "../../../available-topics.js";
import { getTestLabel } from "../quiz";
import type { RandomCategory, SavedTopicTest } from "../types";

interface ResumeTestModalProps {
  test: SavedTopicTest;
  forMode: boolean;
  onResume: () => void;
  onStartNew: () => void;
  onCancel: () => void;
}

export function ResumeTestModal({ test, forMode, onResume, onStartNew, onCancel }: ResumeTestModalProps) {
  const titleId = forMode ? "resume-mode-title" : "resume-title";
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <p className="client-eyebrow">Незавершений тест</p>
        <h2 id={titleId}>{forMode ? "Продовжити чи почати інший?" : "Продовжити чи почати новий?"}</h2>
        <p>
          Залишився {getTestLabel(test)}.
          {!forMode && " Початок нового тесту замінить збережений прогрес."}
        </p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" onClick={onResume}>Продовжити</button>
          <button className="client-secondary" type="button" onClick={onStartNew}>Почати новий</button>
          <button className="client-text-button" type="button" onClick={onCancel}>Скасувати</button>
        </div>
      </section>
    </div>
  );
}

interface CategoryPickerModalProps {
  category: RandomCategory | "";
  remember: boolean;
  onCategoryChange: (category: RandomCategory | "") => void;
  onRememberChange: (remember: boolean) => void;
  onStart: () => void;
  onCancel: () => void;
}

export function CategoryPickerModal({ category, remember, onCategoryChange, onRememberChange, onStart, onCancel }: CategoryPickerModalProps) {
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="category-title">
        <p className="client-eyebrow">Підготовка до іспиту</p>
        <h2 id="category-title">Яку категорію складаєш?</h2>
        <p>До тесту увійдуть загальні питання та додаткові питання вибраної категорії.</p>
        <label className="client-category-label" htmlFor="random-category">
          Категорія посвідчення
        </label>
        <select
          id="random-category"
          className="client-category-select"
          value={category}
          onChange={(event) => onCategoryChange(event.target.value as RandomCategory | "")}
        >
          <option value="">Оберіть категорію</option>
          {Object.entries(RANDOM_TEST_CATEGORIES).map(([key, option]) => (
            <option value={key} key={key}>{option.label}</option>
          ))}
        </select>
        <label className="client-remember-category">
          <input type="checkbox" checked={remember} onChange={(event) => onRememberChange(event.target.checked)} />
          Запам’ятати і більше не питати
        </label>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" disabled={!category} onClick={onStart}>
            Почати тест <span aria-hidden="true">→</span>
          </button>
          <button className="client-text-button" type="button" onClick={onCancel}>Скасувати</button>
        </div>
      </section>
    </div>
  );
}

export function ExamFailedModal({ incorrectCount, onContinue }: { incorrectCount: number; onContinue: () => void }) {
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="exam-failed-title">
        <p className="client-eyebrow">Пробний іспит</p>
        <h2 id="exam-failed-title">Іспит не складено</h2>
        <p>
          За правилами іспиту допускається не більше двох помилок. Ви вже відповіли неправильно на {incorrectCount} питань.
          Можна продовжити — усі питання будуть зараховані до результату.
        </p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" onClick={onContinue}>Продовжити тест</button>
        </div>
      </section>
    </div>
  );
}

export function LeaveTestModal({ onLeave, onCancel }: { onLeave: () => void; onCancel: () => void }) {
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="leave-test-title" aria-describedby="leave-test-description">
        <p className="client-eyebrow">Незавершений тест</p>
        <h2 id="leave-test-title">Покинути тест?</h2>
        <p id="leave-test-description">Результат і час тесту не збережуться. Допущені помилки залишаться для повторення.</p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" onClick={onCancel} autoFocus>Продовжити тест</button>
          <button className="client-secondary" type="button" onClick={onLeave}>Покинути тест</button>
        </div>
      </section>
    </div>
  );
}

export function TicketsIntroModal({ onTry, onClose }: { onTry: () => void; onClose: () => void }) {
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="tickets-intro-title">
        <p className="client-eyebrow">Нове у Roadwise</p>
        <h2 id="tickets-intro-title">Зустрічай тести за білетами</h2>
        <p>Усі доступні питання розподілено на білети по 19–20 питань. Проходь їх у будь-якому порядку й повторюй, коли зручно.</p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" onClick={onTry}>Спробувати білети <span aria-hidden="true">→</span></button>
          <button className="client-secondary" type="button" onClick={onClose}>Можливо, пізніше</button>
        </div>
      </section>
    </div>
  );
}
