import { useState } from "react";
import { useSeo } from "../hooks/useSeo";
import "./TrustPages.css";

const contactEmail = import.meta.env.VITE_CONTACT_EMAIL?.trim() || "grek436@gmail.com";

function Contact() {
  useSeo({
    title: "Контакти | FoodUA",
    description: "Напишіть команді FoodUA з питаннями, пропозиціями або повідомленням про помилку.",
    path: "/contact",
  });
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const email = String(form.get("email") || "").trim();
    const subject = String(form.get("subject") || "").trim();
    const message = String(form.get("message") || "").trim();
    if (!name || !email || !subject || !message) {
      setError("Заповніть усі поля форми.");
      return;
    }
    const body = "Ім’я: " + name + "\nEmail для відповіді: " + email + "\n\n" + message;
    const mailto = "mailto:" + contactEmail + "?subject=" + encodeURIComponent("FoodUA: " + subject) + "&body=" + encodeURIComponent(body);
    window.location.href = mailto;
  }

  return (
    <main className="trust-page">
      <div className="trust-page__content container">
        <span className="trust-page__eyebrow">FoodUA · ми на зв’язку</span>
        <h1>Контакти</h1>
        <p className="trust-page__lead">
          Маєте запитання про рецепт, пропозицію чи помітили помилку? Напишіть нам.
        </p>

        <section className="contact-card">
          <h2>Електронна пошта</h2>
          <a className="contact-card__email" href={"mailto:" + contactEmail}>{contactEmail}</a>
          <p>Або заповніть форму — вона відкриє вашу поштову програму з підготовленим листом.</p>
        </section>

        <form className="contact-form" onSubmit={handleSubmit}>
          <label>
            <span>Ваше ім’я</span>
            <input name="name" autoComplete="name" maxLength="80" required />
          </label>
          <label>
            <span>Ваша електронна пошта</span>
            <input name="email" type="email" autoComplete="email" maxLength="254" required />
          </label>
          <label>
            <span>Тема</span>
            <input name="subject" maxLength="120" required />
          </label>
          <label>
            <span>Повідомлення</span>
            <textarea name="message" rows="6" maxLength="4000" required />
          </label>
          {error && <p className="contact-form__error" role="alert">{error}</p>}
          <button type="submit">Підготувати лист</button>
          <p className="contact-form__note">
            Лист не надсилається автоматично: перевірте його та натисніть «Надіслати» у своїй поштовій програмі.
          </p>
        </form>
      </div>
    </main>
  );
}

export default Contact;
