import { useState } from "react";
import { useAppContext } from "../AppState";
import { pointsLabel } from "../hooks/useLeaderboard";
import { LeaderboardTable } from "./LeaderboardTable";
import { TelegramLoginWidget } from "./TelegramLoginWidget";

export function Leaderboard() {
  const { leaderboard } = useAppContext();
  const [rulesOpen, setRulesOpen] = useState(false);
  const { data, loading, status, failedScores, scoreSending, retryScore, openName, telegramSession, openTelegramLogin, logoutTelegram, telegramLogoutSending } = leaderboard;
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
            <span><img className="client-gingerbread-icon" src="/images/design/gingerbread.png" alt="" aria-hidden="true" /> <strong>{profile.points}</strong> {pointsLabel(profile.points)}</span>
            <div className="client-leaderboard-profile-actions">
              {telegramSession.authenticated
                ? <>
                  <span className="client-telegram-connected">Telegram: {telegramSession.firstName}</span>
                  <button type="button" className="client-text-button" disabled={telegramLogoutSending} onClick={() => void logoutTelegram()}>{telegramLogoutSending ? "Завершення…" : "Вийти"}</button>
                </>
                : telegramSession.enabled && <button type="button" className="client-telegram-login-button" onClick={() => void openTelegramLogin()}><svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" role="img" width="28" height="28" viewBox="0 0 512 512" style={{ color: "rgb(74, 85, 101)", opacity: 1, transform: "rotate(0deg)" }}><linearGradient id="iconifyReact105" x1="256" x2="256" y1="512" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1d93d2"></stop><stop offset="1" stopColor="#38b0e3"></stop></linearGradient><circle cx="256" cy="256" r="256" fill="url(#iconifyReact105)"></circle><path fill="#c8daea" d="m173.3 274.7l30.4 84.1s3.8 7.9 7.9 7.9s64.5-62.9 64.5-62.9l67.3-129.9l-169 79.1z"></path><path fill="#a9c6d8" d="m213.6 296.3l-5.8 62s-2.4 19 16.5 0c19-19 37.2-33.6 37.2-33.6"></path><path fill="#fff" d="m173.8 277.7l-62.5-20.4s-7.5-3-5.1-9.9c.5-1.4 1.5-2.6 4.5-4.7C124.6 233.1 367 146 367 146s6.8-2.3 10.9-.8c2 .6 3.6 2.3 4 4.4c.4 1.8.6 3.7.5 5.5c0 1.6-.2 3.1-.4 5.4c-1.5 23.8-45.7 201.6-45.7 201.6s-2.6 10.4-12.1 10.8c-4.7.2-9.3-1.6-12.6-4.9c-18.6-16-82.8-59.2-97-68.6c-.6-.4-1.1-1.1-1.2-1.9c-.2-1 .9-2.2.9-2.2s111.8-99.4 114.8-109.8c.2-.8-.6-1.2-1.8-.9c-7.4 2.7-136.2 84.1-150.4 93c-.9.2-2 .3-3.1.1"></path></svg></button>}
              <button type="button" className="client-secondary" aria-label={profile.name ? `Змінити ім’я: ${profile.name}` : "Додати ім’я"} onClick={openName}>
                {profile.name || "Додати ім’я"}
              </button>
            </div>
          </div>
        )}
        <LeaderboardTable data={data} loading={loading} />
        {data?.telegramStatusAvailable === false && <p className="client-leaderboard-status" role="status">Не вдалося перевірити Telegram-авторизацію. Рейтинг доступний без позначок.</p>}
        <button
          className="client-leaderboard-rules-trigger"
          type="button"
          aria-label="Правила рейтингу"
          title="Правила рейтингу"
          onClick={() => setRulesOpen(true)}
        >
          <span aria-hidden="true">i</span>
        </button>
        {rulesOpen && (
          <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setRulesOpen(false); }}>
            <section className="client-modal client-leaderboard-rules-modal" role="dialog" aria-modal="true" aria-labelledby="client-leaderboard-rules-title">
              <p className="client-eyebrow">Новорічний рейтинг Roadwise</p>
              <h2 id="client-leaderboard-rules-title">Як заробити пряники?</h2>
              <ul className="client-leaderboard-rules-list">
                <li><strong>Випадковий тест</strong><span>100% — 7 пряників, від 90% — 5, від 70% — 3.</span></li>
                <li><strong>Білет</strong><span>100% — 5 пряників, від 90% — 3, від 70% — 2.</span></li>
                <li><strong>Тест за темою</strong><span>Від 70% — 1 пряник.</span></li>
              </ul>
              <div className="client-telegram-prize client-leaderboard-holiday-prize">
                <img src="/images/design/christmas-gift_2.webp" alt="" aria-hidden="true" />
                <div>
                  <strong>На переможців чекають новорічні подарунки!</strong>
                  <p>Змагайся за місце в рейтингу та святкуй свої успіхи.</p>
                </div>
              </div>
              <div className="client-modal-actions">
                <button className="client-primary" type="button" onClick={() => setRulesOpen(false)}>Зрозуміло</button>
              </div>
            </section>
          </div>
        )}
        {loading && <p role="status">Завантажуємо рейтинг…</p>}
        {status && <p className="client-leaderboard-status" role="status">{status}</p>}
        {failedScores.length > 0 && <button className="client-text-button" type="button" disabled={scoreSending} onClick={retryScore}>Повторити нарахування ({failedScores.length})</button>}
      </div>
    </section>
  );
}

export function TelegramGift() {
  const { leaderboard, view } = useAppContext();
  const { telegramSession, telegramLoginOpen, openTelegramLogin } = leaderboard;
  if (view === "quiz" || !telegramSession.enabled || telegramSession.authenticated || telegramLoginOpen) return null;

  return (
    <button className="client-telegram-gift" type="button" aria-label="Дізнатися про подарунки та вхід через Telegram" onClick={() => void openTelegramLogin()}>
      <img src="/images/design/christmas-gift_2.webp" alt="" aria-hidden="true" />
    </button>
  );
}

export function LeaderboardModals() {
  const { leaderboard } = useAppContext();
  const { data, nameOpen, inviteOpen, welcomeOpen, setWelcomeOpen, dailyReward, dismissDailyReward, name, setName, nameStatus, nameSending, closeName, dismissInvite, saveName,
    telegramLoginOpen, telegramLoginLoading, telegramLoginStatus, telegramBotUsername, telegramChallenge,
    openTelegramLogin, closeTelegramLogin, completeTelegramLogin, failTelegramWidget } = leaderboard;
  return (
    <>
      {telegramLoginOpen && (
        <div className="client-modal-backdrop client-telegram-backdrop font-semibold" onClick={(event) => { if (event.target === event.currentTarget) closeTelegramLogin(); }}>
          <section className="client-modal client-telegram-modal" role="dialog" aria-modal="true" aria-labelledby="client-telegram-login-title" aria-describedby="client-telegram-login-description">
            {/* <div className="client-telegram-icon" aria-hidden="true">
              <img src="/images/design/christmas-gift_2.webp" alt="" aria-hidden="true" />
            </div> */}
            <p className="client-eyebrow">Тренуйся • змагайся • святкуй</p>
            <h2 id="client-telegram-login-title" className="font-bold">Підключити Telegram</h2>
            <p id="client-telegram-login-description" className="client-telegram-lead">Зберігай свої досягнення та змагайся за місце серед найкращих!</p>
            <div className="client-telegram-widget--christmas-hat">
            {telegramLoginLoading && <p role="status">Готуємо захищений вхід…</p>}
            {!telegramLoginLoading && telegramChallenge && telegramBotUsername && (
              <TelegramLoginWidget botUsername={telegramBotUsername} onAuth={(auth) => void completeTelegramLogin(auth)} onError={failTelegramWidget} />
            )}
            {telegramLoginStatus && <p className="client-form-status is-error" role="status">{telegramLoginStatus}</p>}
            {!telegramLoginLoading && !telegramChallenge && (
              <button className="client-secondary" type="button" onClick={() => void openTelegramLogin()}>Спробувати ще</button>
            )}
            </div>
            <ul className="client-telegram-benefits">
              <li><span aria-hidden="true"></span> Зберігай прогрес і результати тестів</li>
              <li><span aria-hidden="true"></span> Повертайся до збережених питань і незавершених тестів</li>
              <li><span aria-hidden="true"></span> Продовжуй навчання на інших пристроях</li>
            </ul>
            <div className="client-telegram-prize">
              <strong>Топ-3 з подарунками</strong>
              <p>Плануємо розігрувати подарунки серед учасників топ-3, які залишать контакти для нагородження. Які саме подарунки — оголосимо пізніше!</p>
            </div>
            <p className="client-telegram-note">Після входу об’єднаємо дані цього браузера з твоїм акаунтом.</p>
            <div className="client-modal-actions client-telegram-actions">
              <button className="client-text-button" type="button" disabled={telegramLoginLoading} onClick={closeTelegramLogin}>Пізніше</button>
            </div>
          </section>
        </div>
      )}
      {dailyReward > 0 && (
        <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) dismissDailyReward(); }}>
          <section className="client-modal client-daily-reward-modal" role="dialog" aria-modal="true" aria-labelledby="client-daily-reward-title">
            <p className="client-eyebrow">Твоя щоденна нагорода</p>
            <div className="client-daily-reward-badge">
              <img src="/images/design/gingerbread.png" alt="" aria-hidden="true" />
              <strong>+{dailyReward}</strong>
              <span>{pointsLabel(dailyReward)}</span>
            </div>
            <h2 id="client-daily-reward-title">Стрік триває!</h2>
            <p>Класно, що ти повернувся. Заходь завтра, щоб підтримати стрік і забрати ще пряники.</p>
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
            <h2 id="client-invite-title">Твої пряники вже чекають!</h2>
            <p>У тебе вже <strong>{data.profile.points} {pointsLabel(data.profile.points)}</strong>. Додай ім’я або псевдонім, щоб брати участь у рейтингу.</p>
            <div className="client-modal-actions"><button className="client-primary" type="button" onClick={() => dismissInvite(true)}>Спробувати <span aria-hidden="true">→</span></button></div>
          </section>
        </div>
      )}
      {welcomeOpen && (
        <div className="client-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setWelcomeOpen(false); }}>
          <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="client-welcome-title">
            <p className="client-eyebrow">Старт у рейтингу</p>
            <h2 id="client-welcome-title">Перші 5 пряників — твої!</h2>
            <p>Нарахували тобі 5 стартових пряників. Складай іспити, заробляй більше та потрапляй у рейтинг користувачів.</p>
            <div className="client-modal-actions"><button className="client-primary" type="button" onClick={() => setWelcomeOpen(false)}>Чудово!</button></div>
          </section>
        </div>
      )}
    </>
  );
}
