const ENDPOINTS = [
  { method: "GET", path: "/api/health", desc: "Estado de la API e integraciones configuradas" },
  { method: "POST", path: "/api/auth", desc: "Encuentra/crea usuario por email y envía código" },
  { method: "POST", path: "/api/auth/token", desc: "Valida código, lo invalida y devuelve JWT" },
  { method: "GET", path: "/api/me", desc: "Perfil del usuario autenticado" },
  { method: "PATCH", path: "/api/me", desc: "Actualiza datos del usuario autenticado" },
  { method: "PATCH", path: "/api/me/address", desc: "Actualiza la dirección del usuario" },
  { method: "POST", path: "/api/sync", desc: "Sincroniza catálogo de Airtable hacia Algolia" },
  { method: "GET", path: "/api/search?q=&offset=0&limit=10", desc: "Busca productos con stock en Algolia" },
  { method: "GET", path: "/api/products/ids", desc: "Lista todos los IDs de productos (para SSG)" },
  { method: "GET", path: "/api/products/{id}", desc: "Obtiene detalle completo de un producto" },
  { method: "POST", path: "/api/order?productId={id}", desc: "Crea orden en DB + preferencia de pago en MercadoPago" },
  { method: "GET", path: "/api/me/orders", desc: "Lista todas las órdenes del usuario autenticado" },
  { method: "GET", path: "/api/order/{orderId}", desc: "Detalle y estado de una orden" },
  { method: "POST", path: "/api/ipn/mercadopago", desc: "Webhook/IPN de MercadoPago para confirmar pagos" },
];

export default function HomePage() {
  return (
    <main style={{ maxWidth: 820, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 8 }}>E-commerce API</h1>
      <p style={{ color: "#9aa4b2", marginTop: 0 }}>
        Next.js Route Handlers · Supabase · Airtable + Algolia · MercadoPago
      </p>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 24 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #262c3a" }}>
            <th style={{ padding: "10px 8px" }}>Método</th>
            <th style={{ padding: "10px 8px" }}>Endpoint</th>
            <th style={{ padding: "10px 8px" }}>Descripción</th>
          </tr>
        </thead>
        <tbody>
          {ENDPOINTS.map((ep) => (
            <tr key={`${ep.method}-${ep.path}`} style={{ borderBottom: "1px solid #1a1f2b" }}>
              <td style={{ padding: "10px 8px", fontFamily: "monospace", fontWeight: 700 }}>
                {ep.method}
              </td>
              <td style={{ padding: "10px 8px", fontFamily: "monospace", color: "#7dd3fc" }}>
                {ep.path}
              </td>
              <td style={{ padding: "10px 8px", color: "#cbd5e1" }}>{ep.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
