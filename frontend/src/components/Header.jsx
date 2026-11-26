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
          Food<span>UA</span>
        </NavLink>

        <nav className="header__nav">
          <NavLink to="/" end>
            Головна
          </NavLink>

          <NavLink to="/recipes">Рецепти</NavLink>

          {user ? <><NavLink to="/profile">Профіль</NavLink>{user.role === "admin" && <NavLink to="/admin">Адмін</NavLink>}<button className="header__logout" onClick={logoutUser}>Вийти</button></> : <><NavLink to="/login">Вхід</NavLink><NavLink to="/register" className="header__register">Реєстрація</NavLink></>}
        </nav>
      </div>
    </header>
  );
}

export default Header;
