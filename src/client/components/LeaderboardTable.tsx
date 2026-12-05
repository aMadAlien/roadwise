import type { LeaderboardData } from "../hooks/useLeaderboard";

export function LeaderboardTable({ data, loading }: { data: LeaderboardData | null; loading: boolean }) {
  const profile = data?.profile;
  const leaders = data?.leaders ?? [];
  const outsideTopTen = Boolean(profile?.name && profile.rank && profile.rank > 10);

  return (
    <>
      {outsideTopTen && <p className="client-leaderboard-own-status">Ти поки не в топ-10 — ось твої бали:</p>}
      <div className="client-leaderboard-table-wrap">
        <table className="client-leaderboard-table" aria-label="Таблиця рейтингу користувачів">
          <thead><tr><th scope="col">Місце</th><th scope="col">Ім’я</th><th scope="col">Бали</th></tr></thead>
          <tbody>
            {Array.from({ length: 10 }, (_, index) => {
              const leader = leaders[index];
              const [first, ...rest] = Array.from(leader?.name ?? "");
              return (
                <tr key={index} className={leader && index < 3 ? `client-leaderboard-place-${index + 1}` : undefined}>
                  <td>{leader ? index + 1 : "—"}</td>
                  <td>{leader ? index === 0 ? <><span className="client-leaderboard-initial">{first}</span>{rest.join("")}</> : leader.name
                    : index === 0 && !loading && data ? "Поки що немає учасників" : ""}</td>
                  <td>{leader?.points ?? ""}</td>
                </tr>
              );
            })}
            {outsideTopTen && profile && (
              <tr className="client-leaderboard-current"><td>{profile.rank}</td><td>{profile.name}</td><td>{profile.points}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
