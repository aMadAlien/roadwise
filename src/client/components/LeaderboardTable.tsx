import type { LeaderboardData } from "../hooks/useLeaderboard";

function ScoreValue({ points }: { points: number }) {
  return (
    <span className="client-score-value">
      <img src="/images/design/gingerbread.png" alt="" aria-hidden="true" />
      {points}
    </span>
  );
}

function TelegramBadge() {
  return (
    <span className="client-telegram-leader-badge" role="img" aria-label="Авторизований через Telegram" title="Авторизований через Telegram">
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="12" fill="currentColor" />
        <path fill="#fff" d="m18.7 5.3-2.6 13c-.2.9-.7 1.1-1.4.7l-4-3-1.9 1.8c-.2.2-.4.4-.8.4l.3-4.1 7.5-6.8c.3-.3-.1-.4-.5-.2l-9.2 5.8-4-1.3c-.9-.3-.9-.9.2-1.3l15.6-6c.7-.3 1.3.2 1.1 1Z" />
      </svg>
    </span>
  );
}

export function LeaderboardTable({ data, loading }: { data: LeaderboardData | null; loading: boolean }) {
  const profile = data?.profile;
  const leaders = data?.leaders ?? [];
  const outsideTopTen = Boolean(profile?.name && profile.rank && profile.rank > 10);

  return (
    <>
      {/* {outsideTopTen && <p className="client-leaderboard-own-status">Ти поки не в топ-10 — ось твої пряники:</p>} */}
      <div className="client-leaderboard-table-wrap">
        <table className="client-leaderboard-table" aria-label="Таблиця рейтингу користувачів">
          <thead><tr><th scope="col">Місце</th><th scope="col">Ім’я</th><th scope="col"><span className="client-score-column-label"><img src="/images/design/gingerbread.png" alt="" aria-hidden="true" />Пряники</span></th></tr></thead>
          <tbody>
            {Array.from({ length: 10 }, (_, index) => {
              const leader = leaders[index];
              const [first, ...rest] = Array.from(leader?.name ?? "");
              return (
                <tr key={index} className={leader && index < 3 ? `client-leaderboard-place-${index + 1}` : undefined}>
                  <td>{leader ? index + 1 : "—"}</td>
                  <td>{leader ? <>{index === 0 ? <><span className="client-leaderboard-initial">{first}</span>{rest.join("")}</> : leader.name}{leader.telegramAuthenticated && <TelegramBadge />}</>
                    : index === 0 && !loading && data ? "Поки що немає учасників" : ""}</td>
                  <td>{leader ? <ScoreValue points={leader.points} /> : ""}</td>
                </tr>
              );
            })}
            {outsideTopTen && profile && (
              <tr className="client-leaderboard-current"><td>{profile.rank}</td><td>{profile.name}{profile.telegramAuthenticated && <TelegramBadge />}</td><td><ScoreValue points={profile.points} /></td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
