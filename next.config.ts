import type { NextConfig } from "next";

// Cabeceras de seguridad para todas las respuestas: el panel no se puede meter en un marco de otra web,
// el navegador no adivina tipos de archivo y hacia fuera solo sale el dominio, nunca la ruta.
const CABECERAS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // La guía de los bots se lee de docs/ al vuelo: hay que subir esos archivos con las rutas que la usan.
  outputFileTracingIncludes: { "/api/bots/guia": ["./docs/bots-api.md", "./docs/prompt-antonio.md"], "/api/bots/arnes": ["./docs/bots-api.md", "./docs/prompt-antonio.md"], "/api/bots/mcp": ["./docs/bots-api.md", "./docs/prompt-antonio.md"] },
  headers() {
    return [{ source: "/:path*", headers: CABECERAS }];
  },
};

export default nextConfig;
