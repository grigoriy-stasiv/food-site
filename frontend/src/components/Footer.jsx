import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p>© 2026 FoodUA. Усі права захищені.</p>
        <nav aria-label="Інформація про сайт">
          <Link to="/about">Про нас</Link>
          <Link to="/privacy">Політика конфіденційності</Link>
          <Link to="/contact">Контакти</Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
