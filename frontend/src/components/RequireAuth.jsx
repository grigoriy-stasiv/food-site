import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { getCurrentUser } from "../services/authService";
import { useSeo } from "../hooks/useSeo";
import "./RequireAuth.css";

function AccessRequired() {
  const { pathname } = useLocation();
  const returnToSubmission = pathname === "/submit-recipe" ? "?next=%2Fsubmit-recipe" : "";
  useSeo({
    title: "Увійди до акаунту | FoodUA",
    description: "Увійди до акаунту FoodUA, щоб користуватися профілем та персональними можливостями.",
    path: pathname,
    noIndex: true,
  });

  return (
    <main className="auth-required">
      <section className="auth-required__card">
        <span aria-hidden="true" className="auth-required__icon">✦</span>
        <p className="auth-required__eyebrow">Твій профіль FoodUA</p>
        <h1>Увійди, щоб продовжити</h1>
        <p className="auth-required__description">Увійди або створи акаунт, щоб користуватися профілем і зберігати улюблені рецепти.</p>
        <div className="auth-required__actions">
          <Link className="auth-required__primary" to={`/login${returnToSubmission}`}>Увійти</Link>
          <Link className="auth-required__secondary" to={`/register${returnToSubmission}`}>Зареєструватися</Link>
        </div>
      </section>
    </main>
  );
}

export default function RequireAuth({ children }) {
  const [user, setUser] = useState(() => getCurrentUser());
  useEffect(() => {
    const syncUser = () => setUser(getCurrentUser());
    window.addEventListener("foodua:authchange", syncUser);
    return () => window.removeEventListener("foodua:authchange", syncUser);
  }, []);
  return user ? children : <AccessRequired />;
}
