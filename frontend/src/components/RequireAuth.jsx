import { Link, useLocation } from "react-router-dom";
import { getCurrentUser } from "../services/authService";
import { useSeo } from "../hooks/useSeo";
import "./RequireAuth.css";

function AccessRequired() {
  const { pathname } = useLocation();
  useSeo({
    title: "Увійди, щоб переглядати рецепти | FoodUA",
    description: "Зареєструйся або увійди в акаунт, щоб переглядати рецепти FoodUA.",
    path: pathname,
    noIndex: true,
  });

  return (
    <main className="auth-required">
      <section className="auth-required__card">
        <span aria-hidden="true" className="auth-required__icon">✦</span>
        <p className="auth-required__eyebrow">Твоя кулінарна колекція</p>
        <h1>Увійди, щоб переглядати рецепти</h1>
        <p className="auth-required__description">Створи безкоштовний акаунт або увійди, щоб відкрити рецепти, інгредієнти та покрокові інструкції.</p>
        <div className="auth-required__actions">
          <Link className="auth-required__primary" to="/login">Увійти</Link>
          <Link className="auth-required__secondary" to="/register">Зареєструватися</Link>
        </div>
      </section>
    </main>
  );
}

export default function RequireAuth({ children }) {
  return getCurrentUser() ? children : <AccessRequired />;
}
