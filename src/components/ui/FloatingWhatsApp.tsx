
import { FaWhatsapp } from 'react-icons/fa';
import { useSiteSettings } from '../../contexts/siteSettings';

export default function FloatingWhatsApp() {
  const { settings } = useSiteSettings();
  const whatsapp = settings?.whatsapp?.replace(/\D/g, '');

  if (!whatsapp) return null;

  return (
    <a
      href={`https://wa.me/${whatsapp}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contactar por WhatsApp"
      className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform duration-300 hover:scale-110"
    >
      <FaWhatsapp size={30} />
    </a>
  );
}
