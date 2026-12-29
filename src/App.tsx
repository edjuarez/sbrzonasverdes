import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";

import HomePage from "./features/home/pages/HomePage";
import WorksPage from "./features/works/pages/WorksPage";
import ContactPage from "./features/contact/pages/ContactPage";
import ServicesPage from "./features/services/pages/ServicesPage";
import AboutPage from "./features/about/pages/AboutPage";
import ScrollToTop from "./components/ScrollToTop";

import { SiteSettingsProvider } from "./contexts/SiteSettingsContext";

function App() {
  return (
    <SiteSettingsProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Navbar />

        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/servicios" element={<ServicesPage />} />
            <Route path="/nosotros" element={<AboutPage />} />
            <Route path="/trabajos" element={<WorksPage />} />
            <Route path="/contacto" element={<ContactPage />} />
          </Routes>
        </main>

        <Footer />
      </BrowserRouter>
    </SiteSettingsProvider>
  );
}

export default App;