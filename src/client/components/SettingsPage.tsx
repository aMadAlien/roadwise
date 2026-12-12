import type { Dispatch, SetStateAction } from "react";
import { writeRawStorage } from "../storage";
import type { AnswerMode, View } from "../types";

interface Props {
  setView: Dispatch<SetStateAction<View>>;
  answerMode: AnswerMode;
  changeAnswerMode: (mode: AnswerMode) => void;
  instructorMode: boolean;
  changeInstructorMode: (enabled: boolean) => void;
}

export function SettingsPage({ setView, answerMode, changeAnswerMode, instructorMode, changeInstructorMode }: Props) {
  return (
    <section className="client-section client-topics-page">
      {/* <button className="client-back-link" type="button" onClick={() => setView("home")}>← Головна</button> */}
      <div className="title__overlay -z-1">
        <p className="client-eyebrow">Персоналізація</p>
        <h1>Режим відповіді</h1>
        <p className="client-lead">Обери, як показувати результат після вибору відповіді. Після входу через Telegram налаштування синхронізуються між пристроями.</p>
      </div>
      <fieldset className="client-answer-modes">
        <legend className="sr-only">Режим відповіді</legend>
        <label className={answerMode === "instant" ? "is-selected" : ""}>
          <input type="radio" name="client-answer-mode" value="instant" checked={answerMode === "instant"} onChange={() => changeAnswerMode("instant")} />
          <span><strong>Миттєва перевірка</strong><small>Після вибору відповіді одразу покажемо, чи вона правильна.</small></span>
        </label>
        <label className={answerMode === "check" ? "is-selected" : ""}>
          <input type="radio" name="client-answer-mode" value="check" checked={answerMode === "check"} onChange={() => changeAnswerMode("check")} />
          <span><strong>Спочатку перевірити</strong><small>Обери відповідь і підтверди її кнопкою «Перевірити». Вибір можна змінити до підтвердження.</small></span>
        </label>
        <label className={answerMode === "auto-correct" ? "is-selected" : ""}>
          <input type="radio" name="client-answer-mode" value="auto-correct" checked={answerMode === "auto-correct"} onChange={() => changeAnswerMode("auto-correct")} />
          <span><strong>Автоперехід після правильної відповіді</strong><small>Правильна відповідь автоматично веде далі; після помилки можна продовжити самостійно.</small></span>
        </label>
      </fieldset>
      <label className="client-instructor-mode">
        <span>
          <strong>Режим інструктора</strong>
          <small>60 питань за 60 хвилин. Випадковий тест і білети охоплюватимуть усі теми.</small>
        </span>
        <input
          type="checkbox"
          checked={instructorMode}
          onChange={(event) => changeInstructorMode(event.target.checked)}
        />
      </label>
      <section className="client-version-switcher" aria-labelledby="client-version-switcher-title">
        <h2 id="client-version-switcher-title">Версія сайту</h2>
        <p>Обери, якою версією Roadwise користуватися. Вибір збережеться на цьому пристрої.</p>
        <nav aria-label="Версії сайту">
          <a href="/" data-site-version="legacy" onClick={() => writeRawStorage("roadwise-version-preference", "legacy")}>
            Стара версія
          </a>
          <a href="/v3/" aria-current="page" data-site-version="updated" onClick={() => writeRawStorage("roadwise-version-preference", "updated")}>
            Оновлена версія
          </a>
        </nav>
      </section>
    </section>
  );
}
