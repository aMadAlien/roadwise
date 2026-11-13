export function ClearSavedModal({ count, onClear, onCancel }: { count: number; onClear: () => void; onCancel: () => void }) {
  return (
    <div className="client-modal-backdrop">
      <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="clear-saved-title">
        <p className="client-eyebrow">Підтвердження дії</p>
        <h2 id="clear-saved-title">Очистити збережені питання?</h2>
        <p>Буде видалено {count} питань. Відновити список не вдасться.</p>
        <div className="client-modal-actions">
          <button className="client-primary" type="button" onClick={onClear}>Очистити</button>
          <button className="client-secondary" type="button" onClick={onCancel}>Скасувати</button>
        </div>
      </section>
    </div>
  );
}
