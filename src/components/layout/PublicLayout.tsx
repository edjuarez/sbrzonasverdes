import { Outlet } from "react-router-dom";
import { HomeContentProvider } from "../../contexts/HomeContentContext";
import Footer from "./Footer";
import Navbar from "./Navbar";
import FloatingWhatsApp from '../ui/FloatingWhatsApp';

export default function PublicLayout() {
  return (
    <HomeContentProvider>
      <Navbar />
      <main>
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsApp />
    </HomeContentProvider>
  );
}
