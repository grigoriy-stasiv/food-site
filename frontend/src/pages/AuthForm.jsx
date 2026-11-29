import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getAuthError, loginUser, registerUser } from "../services/authService";
import "./AuthForm.css";
import { useSeo } from "../hooks/useSeo";

function AuthForm({ mode }) {
  const registering = mode === "register";
  useSeo({ title: `${registering ? "Реєстрація" : "Вхід"} | FoodUA`, description: "Кулінарна спільнота FoodUA: зберігай улюблені рецепти та ділися враженнями.", path: registering ? "/register" : "/login", noIndex: true });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (registering && password !== confirmPassword) {
      setError("Паролі не збігаються.");
      return;
    }
    setSubmitting(true);
    try {
      const user = registering
        ? await registerUser({ name, email, password })
        : await loginUser({ email, password });
      const requestedDestination = searchParams.get("next");
      const safeDestination = requestedDestination === "/submit-recipe" ? requestedDestination : null;
      const destination = user.role === "admin"
        ? "/admin"
        : safeDestination || (registering ? "/recipes" : "/");
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getAuthError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="auth-card__eyebrow">Кулінарна спільнота FoodUA</span>
        <h1>{registering ? "Створи свій акаунт" : "Раді тебе бачити"}</h1>
        <p className="auth-card__intro">{registering ? "Зберігай улюблені рецепти й ділися враженнями." : "Увійди, щоб повернутися до своїх улюблених рецептів."}</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {registering && <label>Ім’я<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Як до тебе звертатися?" /></label>}
          <label>Електронна пошта<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} placeholder="name@example.com" /></label>
          <label>Пароль<input type="password" autoComplete={registering ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={72} placeholder="Щонайменше 8 символів" /></label>
          {registering && <label>Повтори пароль<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} maxLength={72} placeholder="Введи пароль ще раз" /></label>}
          {error && <p className="auth-form__error" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? "Зачекай…" : registering ? "Зареєструватися" : "Увійти"}</button>
        </form>
        <p className="auth-card__switch">{registering ? "Вже маєш акаунт?" : "Ще не маєш акаунта?"} <Link to={registering ? "/login" : "/register"}>{registering ? "Увійти" : "Зареєструватися"}</Link></p>
      </section>
    </main>
  );
}

export default AuthForm;
