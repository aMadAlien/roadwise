import type { Instructor } from "../types";
import { instructorPath } from "../routes";

export function InstructorCard({ instructor }: { instructor: Instructor }) {
  return (
    <article className="ins-card">
      <a className="ins-card-photo" href={instructorPath(`/instructor/${instructor.slug}`)} aria-label={`Переглянути профіль ${instructor.firstName} ${instructor.lastName}`}>
        {instructor.portraitUrl && <img src={instructor.portraitUrl} alt={`Портрет інструктора ${instructor.firstName}`} loading="lazy" />}
      </a>
      <div className="ins-card-body">
        <div className="ins-card-heading">
          <div>
            <h3>{instructor.firstName} {instructor.lastName}</h3>
            <p className="ins-card-location">{instructor.city} · {instructor.districts.slice(0, 2).join(", ")}</p>
          </div>
          <span className="ins-card-price"><strong>{instructor.price}</strong><small>грн / заняття</small></span>
        </div>
        <div className="ins-car-line">
          <span className="ins-icon" aria-hidden="true">⌁</span>
          <span>{instructor.carMake} {instructor.carModel} · {instructor.carYear}</span>
          <span className="ins-transmission">{instructor.transmission}</span>
        </div>
        <div className="ins-card-tags">
          {instructor.categories.map((category) => <span key={category}>Категорія {category}</span>)}
          <span>{instructor.durationMinutes} хв</span>
          {instructor.schools?.map((school) => <a key={school.slug} href={instructorPath(`/instructors/schools/${school.slug}`)}>Автошкола: {school.name}</a>)}
        </div>
        <p className="ins-card-description">{instructor.description}</p>
        <a className="ins-button ins-button--outline ins-card-link" href={instructorPath(`/instructor/${instructor.slug}`)}>
          Переглянути профіль <span aria-hidden="true">→</span>
        </a>
      </div>
    </article>
  );
}
