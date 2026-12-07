import { useAppContext } from "../AppState";
import { pointsLabel } from "../hooks/useLeaderboard";
import { LeaderboardTable } from "./LeaderboardTable";

export function Leaderboard() {
  const { leaderboard } = useAppContext();
  const { data, loading, status, failedScores, scoreSending, retryScore, openName } = leaderboard;
  const profile = data?.profile;

  return (
    <section className="client-section client-leaderboard" aria-labelledby="client-leaderboard-title">
      <div className="client-section-heading">
        <div>
          <p className="client-eyebrow">Твій результат серед інших</p>
          <h2 id="client-leaderboard-title">Рейтинг користувачів</h2>
        </div>
        <span>ТОП 10</span>
      </div>
      <div className="client-leaderboard-card">
        {profile && (
          <div className="client-leaderboard-profile">
            <span>★ <strong>{profile.points}</strong> {pointsLabel(profile.points)}</span>
            <button type="button" className="client-secondary" aria-label={profile.name ? `Змінити ім’я: ${profile.name}` : "Додати ім’я"} onClick={openName}>
              {profile.name || "Додати ім’я"}
            </button>
          </div>
        )}
        <LeaderboardTable data={data} loading={loading} />
        <p className="client-leaderboard-rules">Випадковий тест або білет: 100% — 7 балів, від 90% — 5, від 70% — 3.<br />Тест за темою: від 70% — 1 бал.</p>
        {loading && <p role="status">Завантажуємо рейтинг…</p>}
        {status && <p className="client-leaderboard-status" role="status">{status}</p>}
        {failedScores.length > 0 && <button className="client-text-button" type="button" disabled={scoreSending} onClick={retryScore}>Повторити нарахування ({failedScores.length})</button>}
      </div>
    </section>
  );
}

export function LeaderboardModals() {
  const { leaderboard } = useAppContext();
  const { data, nameOpen, inviteOpen, welcomeOpen, setWelcomeOpen, dailyReward, dismissDailyReward, name, setName, nameStatus, nameSending, closeName, dismissInvite, saveName } = leaderboard;
  return (
    <>
      {dailyReward > 0 && (
        <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) dismissDailyReward(); }}>
          <section className="client-modal client-daily-reward-modal" role="dialog" aria-modal="true" aria-labelledby="client-daily-reward-title">
            <p className="client-eyebrow">Твоя щоденна нагорода</p>
            <div className="client-daily-reward-badge">
              <span aria-hidden="true">🔥</span>
              <strong>+{dailyReward}</strong>
              <span>{pointsLabel(dailyReward)}</span>
            </div>
            <h2 id="client-daily-reward-title">Стрік триває!</h2>
            <p>Класно, що ти повернувся. Заходь завтра, щоб підтримати стрік і забрати ще бали.</p>
            <div className="client-modal-actions">
              <button className="client-primary client-daily-reward-cta" type="button" onClick={dismissDailyReward}>Продовжити</button>
            </div>
          </section>
        </div>
      )}
      {nameOpen && (
        <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) closeName(); }}>
          <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="client-name-title">
            <p className="client-eyebrow">Знайомство</p>
            <h2 id="client-name-title">Як до тебе звертатись?</h2>
            <p>Вкажи ім’я або псевдонім, щоб з’явитися в рейтингу.</p>
            <form className="client-feedback-form" onSubmit={(event) => void saveName(event)}>
              <label htmlFor="client-profile-name">Твоє ім’я</label>
              <input id="client-profile-name" name="name" type="text" maxLength={30} autoComplete="nickname" required autoFocus value={name} onChange={(event) => setName(event.target.value)} />
              {nameStatus && <p className="client-form-status is-error" role="status">{nameStatus}</p>}
              <div className="client-modal-actions">
                <button className="client-primary" type="submit" disabled={nameSending || !name.trim()}>{nameSending ? "Зберігаємо…" : "Зберегти ім’я"}</button>
                <button className="client-text-button" type="button" disabled={nameSending} onClick={closeName}>Пізніше</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {inviteOpen && data && (
        <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) dismissInvite(); }}>
          <section className="client-modal client-leaderboard-invite" role="dialog" aria-modal="true" aria-labelledby="client-invite-title">
            <button className="client-leaderboard-close" type="button" aria-label="Закрити" onClick={() => dismissInvite()}>×</button>
            <p className="client-eyebrow">Рейтинг користувачів</p>
            <h2 id="client-invite-title">Твої бали вже чекають!</h2>
            <p>У тебе вже <strong>{data.profile.points} {pointsLabel(data.profile.points)}</strong>. Додай ім’я або псевдонім, щоб брати участь у рейтингу.</p>
            <div className="client-modal-actions"><button className="client-primary" type="button" onClick={() => dismissInvite(true)}>Спробувати <span aria-hidden="true">→</span></button></div>
          </section>
        </div>
      )}
      {welcomeOpen && (
        <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setWelcomeOpen(false); }}>
          <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="client-welcome-title">
            <p className="client-eyebrow">Старт у рейтингу</p>
            <h2 id="client-welcome-title">Перші 5 балів — твої!</h2>
            <p>Нарахували тобі 5 стартових балів. Складай іспити, заробляй більше та потрапляй у рейтинг користувачів.</p>
            <div className="client-modal-actions"><button className="client-primary" type="button" onClick={() => setWelcomeOpen(false)}>Чудово!</button></div>
          </section>
        </div>
      )}
    </>
  );
}
