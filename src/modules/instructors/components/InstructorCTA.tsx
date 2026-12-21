import { instructorPath } from "../routes";
import { useInstructorAuth } from "./InstructorAuth";

export function InstructorCTA() {
  const { session } = useInstructorAuth();

  if (session?.authenticated) return null;
  return (
    <section className="ins-cta">
      <div className="ins-cta-mark" aria-hidden="true">
        {/* <svg viewBox="0 0 64 64"><path d="M12 39h40l-4-13a7 7 0 0 0-7-5H23a7 7 0 0 0-7 5l-4 13Zm4 0v9m32-9v9M18 48h28M21 31h22" /><circle cx="21" cy="42" r="3" /><circle cx="43" cy="42" r="3" /></svg> */}
        <img width={30} height={30} src="https://img.icons8.com/?size=100&id=kfRfIRUL7jMk&format=png&color=000000" alt="car" />
      </div>
      <div>
        <p className="ins-eyebrow">Для тих, хто навчає</p>
        <h2>Ти інструктор з водіння?</h2>
        <p>Створи профіль на Roadwise, розкажи про свої послуги та стань доступним для майбутніх водіїв.</p>
      </div>
      <a className="ins-button ins-button--light" href={instructorPath("/instructors/register")}>Додати свій профіль <span aria-hidden="true">→</span></a>
    </section>
  );
}
