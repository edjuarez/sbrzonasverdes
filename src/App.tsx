import { BrowserRouter, Route, Routes } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import PublicLayout from "./components/layout/PublicLayout";

import HomePage from "./features/home/pages/HomePage";
import WorksPage from "./features/works/pages/WorksPage";
import ContactPage from "./features/contact/pages/ContactPage";
import ServicesPage from "./features/services/pages/ServicesPage";
import AboutPage from "./features/about/pages/AboutPage";
import GalleryPage from "./features/gallery/pages/GalleryPage";

import { SiteSettingsProvider } from "./contexts/SiteSettingsContext";

import { AdminAuthLayout } from "./features/admin/auth/RequireAdminAuth";
import RequireAdminAuth from "./features/admin/auth/RequireAdminAuth";
import AdminLayout from "./features/admin/layout/AdminLayout";
import AdminLoginPage from "./features/admin/pages/AdminLoginPage";
import AdminDashboardPage from "./features/admin/pages/AdminDashboardPage";
import HeroAdminPage from "./features/admin/pages/HeroAdminPage";
import AboutAdminPage from "./features/admin/pages/AboutAdminPage";
import ServicesAdminPage from "./features/admin/pages/ServicesAdminPage";
import ProjectsAdminPage from "./features/admin/pages/ProjectsAdminPage";
import GalleryAdminPage from "./features/admin/pages/GalleryAdminPage";
import BenefitsAdminPage from "./features/admin/pages/BenefitsAdminPage";
import ContactAdminPage from "./features/admin/pages/ContactAdminPage";
import FooterAdminPage from "./features/admin/pages/FooterAdminPage";
import SettingsAdminPage from "./features/admin/pages/SettingsAdminPage";

function App() {
  return (
    <SiteSettingsProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/servicios" element={<ServicesPage />} />
            <Route path="/nosotros" element={<AboutPage />} />
            <Route path="/trabajos" element={<WorksPage />} />
            <Route path="/galeria" element={<GalleryPage />} />
            <Route path="/contacto" element={<ContactPage />} />
          </Route>

          <Route path="/admin" element={<AdminAuthLayout />}>
            <Route path="login" element={<AdminLoginPage />} />
            <Route element={<RequireAdminAuth />}>
              <Route element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="hero" element={<HeroAdminPage />} />
                <Route path="about" element={<AboutAdminPage />} />
                <Route path="services" element={<ServicesAdminPage />} />
                <Route path="projects" element={<ProjectsAdminPage />} />
                <Route path="gallery" element={<GalleryAdminPage />} />
                <Route path="benefits" element={<BenefitsAdminPage />} />
                <Route path="contact" element={<ContactAdminPage />} />
                <Route path="footer" element={<FooterAdminPage />} />
                <Route path="settings" element={<SettingsAdminPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </SiteSettingsProvider>
  );
}

export default App;
