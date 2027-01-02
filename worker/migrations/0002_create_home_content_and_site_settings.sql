
-- =========================================
-- HOME CONTENT
-- Una fila por cada sección editable del Home
-- =========================================

CREATE TABLE IF NOT EXISTS home_content (
  section TEXT PRIMARY KEY,
  content TEXT NOT NULL CHECK (json_valid(content)),
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- HERO
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'hero',
  '{"title":"s","description":"","buttonText":"Contactanos","slides":[]}'
);

-- ABOUT
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'about',
  '{"title":"","description":"","image":null}'
);

-- SERVICES
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'services',
  '{"title":"","description":"","items":[]}'
);

-- PROJECTS / HOME FEATURED
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'projects',
  '{"title":"","description":"","featuredMediaIds":[]}'
);

-- BENEFITS
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'benefits',
  '{"title":"","description":"","items":[]}'
);

-- CONTACT
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'contact',
  '{"title":"","description":"","buttonText":"Contactanos"}'
);

-- FOOTER
INSERT OR IGNORE INTO home_content (section, content)
VALUES (
  'footer',
  '{"description":"","links":[]}'
);


-- =========================================
-- SITE SETTINGS
-- Datos generales compartidos del negocio
-- =========================================

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key TEXT PRIMARY KEY,
  content TEXT NOT NULL CHECK (json_valid(content)),
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Configuración inicial del negocio
INSERT OR IGNORE INTO site_settings (setting_key, content)
VALUES (
  'business',
  '{
    "name": "SBR Zonas Verdes",
    "phone": "",
    "whatsapp": "",
    "email": "",
    "address": "",
    "serviceArea": "Elche y alrededores",
    "social": {
      "instagram": "",
      "facebook": ""
    }
  }'
);
