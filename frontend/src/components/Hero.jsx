import { Link } from "react-router-dom";
import { responsiveImage } from "../utils/responsiveImage";
import "./Hero.css";
function Hero() {
  return (
    <section className="hero">
      <div className="container hero__content">
        <div className="hero__text">
          <span className="hero__label">Смачно, просто, по-домашньому</span>

          <h1>
            Готуй із задоволенням
            <span> кожного дня!</span>
          </h1>

          <p>
            Відкривай нові смаки, знаходь улюблені рецепти та створюй кулінарні
            шедеври разом із нами.
          </p>

          <Link to="/recipes" className="hero__button">
            Переглянути рецепти
          </Link>
        </div>

        <div className="hero__image">
          <img
            {...responsiveImage("https://images.unsplash.com/photo-1547592180-85f173990554", "(max-width: 900px) 100vw, 60vw")}
            alt="Смачна домашня їжа"
            width="900"
            height="600"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
}

export default Hero;
