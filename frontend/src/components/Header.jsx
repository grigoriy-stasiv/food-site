import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { getCurrentUser, logoutUser } from "../services/authService";
import "./Header.css";

function Header() {
  const [user, setUser] = useState(() => getCurrentUser());

  useEffect(() => {
    const syncUser = () => setUser(getCurrentUser());
    window.addEventListener("foodua:authchange", syncUser);
    window.addEventListener("storage", syncUser);
    return () => {
      window.removeEventListener("foodua:authchange", syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, []);

  return (
    <header className="header">
      <div className="container header__container">
        <NavLink to="/" className="header__logo">
          <svg className="header__logo-mark" viewBox="0 0 40 40" aria-hidden="true">
            <rect x="1" y="1" width="38" height="38" rx="12" fill="currentColor" />
            <path d="M14.5 17.5c-1.4-1.8-.7-3.2.8-4.5M20 17c-1.5-2-.8-3.5.7-5M25.5 17.5c-1.2-1.8-.4-3.2 1.1-4.4" fill="none" stroke="#e8ad67" strokeLinecap="round" strokeWidth="2" />
            <path d="M12 21h16l-1.2 9H13.2L12 21ZM10 23h2M28 23h2M17 18.5h6" fill="none" stroke="#fff8ef" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2" />
            <path d="M15.5 20.5c.6-.9 1.5-1.4 2.5-1.4s1.9.5 2.5 1.4M22 20.5c.5-.8 1.2-1.2 2.1-1.3" fill="none" stroke="#fff8ef" strokeLinecap="round" strokeWidth="1.4" opacity=".8" />
          </svg>
          <span className="header__logo-type"><span className="header__logo-word">Food<span>UA</span></span><span className="header__logo-tagline">СМАЧНО ЩОДНЯ</span></span>
        </NavLink>

        <nav className="header__nav">
          <NavLink to="/" end>
            Головна
          </NavLink>

          <NavLink to="/recipes">Рецепти</NavLink>
          <NavLink to="/gallery">Галерея</NavLink>

          {user ? <><NavLink to="/submit-recipe">Подати рецепт</NavLink><NavLink to="/profile">Профіль</NavLink>{user.role === "admin" && <NavLink to="/admin">Адмін</NavLink>}<button className="header__logout" onClick={logoutUser}>Вийти</button></> : <><NavLink to="/login">Вхід</NavLink><NavLink to="/register" className="header__register">Реєстрація</NavLink></>}
        </nav>
      </div>
    </header>
  );
}

export default Header;
