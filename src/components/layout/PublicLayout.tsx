import { Outlet } from "react-router-dom";
import { HomeContentProvider } from "../../contexts/HomeContentContext";
import AppLoader from "../AppLoader";
import FloatingWhatsApp from "../ui/FloatingWhatsApp";
import Footer from "./Footer";
import Navbar from "./Navbar";

export default function PublicLayout() {
  return (
    <HomeContentProvider>
      <Navbar />
      <AppLoader
        footer={
          <>
            <Footer />
            <FloatingWhatsApp />
          </>
        }
      >
        <Outlet />
      </AppLoader>
    </HomeContentProvider>
  );
}
