import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "E-commerce API",
  description: "Backend API para el desafío de E-commerce (Next.js + Supabase + Airtable + Algolia + MercadoPago)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "2rem", background: "#0b0d12", color: "#eef2f7" }}>
        {children}
      </body>
    </html>
  );
}
