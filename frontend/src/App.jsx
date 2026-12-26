import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import Home from "./pages/Home";
import Recipes from "./pages/Recipes";
import Gallery from "./pages/Gallery";
import RecipeDetails from "./pages/RecipeDetails";
import RecipeCategory from "./pages/RecipeCategory";
import RecipeSubmission from "./pages/RecipeSubmission";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Admin from "./pages/Admin";
import Profile from "./pages/Profile";
import About from "./pages/About";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Contact from "./pages/Contact";
import Header from "./components/Header";
import Footer from "./components/Footer";
import RequireAuth from "./components/RequireAuth";
import SessionTimeout from "./components/SessionTimeout";
import { recordPageView } from "./services/recipeService";
import { trackGooglePageView } from "./services/googleAnalytics";

function ViewTracker() {
  const { pathname } = useLocation();
  const lastPath = useRef("");

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return;
    trackGooglePageView(pathname);
    recordPageView(pathname).catch(() => {});
  }, [pathname]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ViewTracker />
      <SessionTimeout />
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/recipes" element={<Recipes />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/recipes/salaty" element={<RecipeCategory />} />
        <Route path="/recipes/deserty" element={<RecipeCategory />} />
        <Route path="/recipes/supy" element={<RecipeCategory />} />
        <Route path="/recipes/sushi" element={<RecipeCategory />} />
        <Route path="/recipes/:id" element={<RecipeDetails />} />
        <Route path="/submit-recipe" element={<RequireAuth><RecipeSubmission /></RequireAuth>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
        <Route path="/about" element={<About />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/contact" element={<Contact />} />
      </Routes>

      <Footer />
    </BrowserRouter>
  );
}

export default App;
