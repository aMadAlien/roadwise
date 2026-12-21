import type { Dispatch, SetStateAction } from "react";
import type { useStatistics } from "../hooks/useStatistics";
import type { HistoryEntry, Question, SavedTopicTest, View } from "../types";
import { ResumeTestNotice } from "./Notices";
import Button from "../elements/Button";
import { Leaderboard } from "./Leaderboard";

interface Props extends Pick<ReturnType<typeof useStatistics>, "homeAverages" | "streakDays" | "topicProgressStats"> {
  setView: Dispatch<SetStateAction<View>>;
  interruptedTest: SavedTopicTest | null;
  resumeInterruptedTest: () => void;
  history: HistoryEntry[];
  average: number | null;
  requestMode: (mode: "random" | "mistakes") => void;
  instructorMode: boolean;
  errors: string[];
  savedQuestions: Question[];
  openTickets: () => Promise<void>;
}

export function HomePage({
  setView, interruptedTest, resumeInterruptedTest, history, average, homeAverages,
  streakDays, topicProgressStats, requestMode, errors,
  savedQuestions, openTickets, instructorMode,
}: Props) {
  return (
    <>
      {/* {interruptedTest && <ResumeTestNotice test={interruptedTest} onResume={resumeInterruptedTest} />} */}
      <section className="client-hero title__overlay">
        <div>
          {/* <p className="client-eyebrow">Твій простір для підготовки</p> */}
          <p className="client-eyebrow--accent">Безкоштовні тести ПДР</p>
          <h1>
            Тести ПДР
            <br />
            України
            <br />
            <em> онлайн.</em>
          </h1>
          <p className="client-lead">
            {/* Тренуйся за темами, проходь пробні іспити та закріплюй питання, у яких помилився. */}
            Тренуйся, вивчай правила <br /> та складай іспит впевнено!
          </p>
          <button className="client-primary" type="button" onClick={() => setView("topics")}>
            Обрати тему <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <section className="client-hero__start-block">
        <img src="/images/design/notebook.webp" alt="" />
        {/* <div className="client-hero__start"></div> */}
        <div className="">
          <p className="rotate-[-3deg] -ml-1 my-3 text-[clamp(1.1rem,5.8cqw,1.5rem)] font-bold leading-[120%]">Обирай режим і починай тест!</p>
          <Button className="rotate-[-2deg] text-[clamp(0.9rem,4.3cqw,1.125rem)] text-nowrap flex items-center gap-2" type="button" onClick={() => requestMode("random")}>
            Розпочати тест <svg xmlns="http://www.w3.org/2000/svg" width="0.5em" height="1em" viewBox="0 0 12 24"><title>arrow-filled</title><path fill="currentColor" fillRule="evenodd" d="M10.157 12.711L4.5 18.368l-1.414-1.414l4.95-4.95l-4.95-4.95L4.5 5.64l5.657 5.657a1 1 0 0 1 0 1.414" /></svg>
          </Button>
        </div>
      </section>


      <section className="client-hero__stats-block">
        <div className="client-hero__stats absolute"></div>

        <div className="flex gap-2 items-center ml-2 rotate-[1deg]">
          <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" role="img" width="20" height="20" viewBox="0 0 24 24" style={{ opacity: 1, transform: 'rotate(0deg)', color: 'rgb(42, 141, 67)' }}><path fill="currentColor" d="M21 21H3v-2h18zM8 10H4v7h4zm6-7h-4v14h4zm6 3h-4v11h4z"></path></svg>
          <p className="text-[clamp(0.7rem,3.4cqw,0.875rem)] font-semibold text-gray-300">Наша статистика</p>
        </div>

        <div className="flex gap-2 items-center w-[80%] ml-6 rotate-[-1deg]">

          <div className="">
            <div className="text-[clamp(1.6rem,8.7cqw,2.25rem)] leading-[100%] text-white font-bold">208</div>
            <p className="text-[clamp(0.65rem,3.4cqw,0.875rem)] font-light text-gray-200">користувачів вже склали тести</p>
          </div>

          <div className="h-[clamp(48px,16cqw,70px)] w-[3px] shrink-0 bg-gray-700" />

          <div className="">
            <div className="text-[clamp(1.6rem,8.7cqw,2.25rem)] leading-[100%] text-white font-bold">73</div>
            <p className="text-[clamp(0.65rem,3.4cqw,0.875rem)] font-light text-gray-200">успішно складено іспитів</p>
          </div>

        </div>


        <img width={120} src="https://cdn3d.iconscout.com/3d/premium/thumb/trophy-3d-icon-png-download-10410936.png" alt="" />
      </section>

      <section className="client-stats" aria-label="Статистика">
        <article>
          <span>Пройдено тестів</span>
          <strong>{history.length}</strong>
          <small>Збережено на цьому пристрої</small>
        </article>
        <article>
          <span>Середній результат</span>
          <strong>{average === null ? "—" : `${average}%`}</strong>
          <div className="client-stat-submetrics">
            <span><strong>{homeAverages.week}</strong><small>7 днів</small></span>
            <span><strong>{homeAverages.today}</strong><small>сьогодні</small></span>
          </div>
        </article>
        <article>
          <span>Активна серія</span>
          <strong>{streakDays}</strong>
          <small>днів поспіль</small>
        </article>
        {/* <article>
          <span>Прогрес тем</span>
          <strong>{topicProgressStats.passed}</strong>
          <small>тем із результатом 90%+</small>
          <small>{topicProgressStats.notStarted} ще не розпочато</small>
        </article> */}
      </section>

      <Leaderboard />

      <section className="client-section">
        <div className="client-section-heading">
          <div>
            <p className="client-eyebrow">Почати тренування</p>
            <h2>Обери формат</h2>
          </div>
          <span>01 / 03</span>
        </div>
        <div className="client-mode-grid">
          <button className="client-mode-card" type="button" onClick={() => setView("topics")}>
            <span className="client-mode-number">01</span>
            <strong>За темою</strong>
            <span>Зосередься на конкретному розділі</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card is-primary" type="button" onClick={() => requestMode("random")}>
            <span className="client-mode-number">02</span>
            <strong>Випадковий тест</strong>
            <span>{instructorMode ? "60 питань за 60 хвилин" : "20 питань, як на теоретичному іспиті"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card" type="button" onClick={() => requestMode("mistakes")}>
            <span className="client-mode-number">03</span>
            <strong>Мої помилки</strong>
            <span>{errors.length ? `${errors.length} питань для повторення` : "Поки помилок немає"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card" type="button" onClick={() => void openTickets()}>
            <span className="client-mode-number">04</span>
            <strong>Білети</strong>
            <span>{instructorMode ? "60 питань з усіх тем" : "Повні іспити по 19–20 питань"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="client-mode-card" type="button" onClick={() => setView("saved")}>
            <span className="client-mode-number">05</span>
            <strong>Збережені питання</strong>
            <span>{savedQuestions.length ? `${savedQuestions.length} питань у списку` : "Збирай питання для повторення"}</span>
            <span className="client-mode-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      </section>
    </>
  );
}
