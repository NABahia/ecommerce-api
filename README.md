# E-commerce API (Nivel 3)

Backend API para e-commerce construido con **Next.js (App Router Route Handlers)**, **Supabase (PostgreSQL)**, **Airtable + Algolia**, **Resend/SendGrid** y **MercadoPago**.

## Colección de Postman

- Archivo listo para importar en Postman: [`postman/ecommerce-api.postman_collection.json`](./postman/ecommerce-api.postman_collection.json)
- **URL pública de Postman:** _(pegar aquí el link público luego de publicar tu colección en Postman)_

---

## Endpoints

Base URL local: `http://localhost:3001/api`  
Base URL producción (Vercel): `https://tu-proyecto.vercel.app/api`

| Método  | Ruta                               | Auth                         | Descripción                                                                                                                                    |
| ------- | ---------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`   | `/api/health`                      | No                           | Estado de la API y qué integraciones están configuradas                                                                                        |
| `POST`  | `/api/auth`                        | No                           | Encuentra o crea un usuario por email y le envía un código de 6 dígitos                                                                        |
| `POST`  | `/api/auth/token`                  | No                           | Valida email + código, invalida el código y devuelve un JWT                                                                                    |
| `GET`   | `/api/me`                          | Bearer                       | Devuelve los datos del usuario autenticado                                                                                                     |
| `PATCH` | `/api/me`                          | Bearer                       | Modifica datos del usuario (`name`, `phone`, `address`)                                                                                        |
| `PATCH` | `/api/me/address`                  | Bearer                       | Modifica el objeto de dirección del usuario                                                                                                    |
| `POST`  | `/api/sync`                        | `x-sync-secret` _(opcional)_ | Sincroniza todos los productos de Airtable hacia Algolia                                                                                       |
| `GET`   | `/api/search?q=&offset=0&limit=10` | No                           | Busca productos en Algolia filtrando solo los que tienen stock                                                                                 |
| `GET`   | `/api/products/ids`                | No                           | Devuelve todos los IDs de productos (ideal para `getStaticPaths` en SSG)                                                                       |
| `GET`   | `/api/products/{id}`               | No                           | Obtiene toda la data de un producto                                                                                                            |
| `POST`  | `/api/order?productId={id}`        | Bearer                       | Crea una orden en DB + preferencia de pago en MercadoPago y devuelve `{ orderId, url }`                                                        |
| `GET`   | `/api/me/orders`                   | Bearer                       | Devuelve todas las órdenes del usuario con su estado                                                                                           |
| `GET`   | `/api/order/{orderId}`             | Bearer                       | Devuelve una orden completa incluyendo su estado                                                                                               |
| `POST`  | `/api/ipn/mercadopago`             | Webhook MP                   | Verifica el pago en MercadoPago, actualiza la orden a `paid`, envía email al comprador y genera aviso interno (email y/o registro en Airtable) |

---

## Configuración paso a paso

### 1. Instalar dependencias y variables de entorno

```bash
yarn install
cp .env.example .env.local
```

Completá los valores en `.env.local` según los servicios debajo.

### 2. Supabase (PostgreSQL)

1. Creá un proyecto en [Supabase](https://supabase.com/).
2. Abrí **SQL Editor**, pegá el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y ejecutalo.
3. En **Project Settings -> API**, copiá:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

### 3. Airtable (Catálogo + Aviso interno de órdenes)

1. Creá una base en [Airtable](https://airtable.com/) con una tabla `Products` con columnas sugeridas:
   - `Title` (Single line text)
   - `Description` (Long text)
   - `Price` (Number / Currency)
   - `Stock` (Number)
   - `In stock` (Checkbox)
   - `Category` (Single line text)
   - `Images` (Attachment o URL)
2. _(Opcional para aviso interno de compras)_ Creá una tabla `OrdersLog` con columnas:
   - `OrderId`, `PaymentId`, `BuyerEmail`, `ProductId`, `ProductTitle`, `Price`, `Currency`, `Status`
3. Generá un Personal Access Token con permisos `data.records:read` y `data.records:write` para esa base y completá `AIRTABLE_API_KEY`, `AIRTABLE_BASE_ID`, `AIRTABLE_PRODUCTS_TABLE` y `AIRTABLE_ORDERS_TABLE`.

### 4. Algolia (Búsqueda)

1. Creá una app e índice `products` en [Algolia](https://www.algolia.com/).
2. Copiá `Application ID` → `ALGOLIA_APP_ID` y `Admin API Key` → `ALGOLIA_API_KEY`.
3. Ejecutá `POST /api/sync` para indexar tus productos desde Airtable (esto también configura `inStock` y `stock` para el filtro de stock).

### 5. Email (Resend o SendGrid)

- Configurá `RESEND_API_KEY` **o** `SENDGRID_API_KEY`, más `EMAIL_FROM` y `INTERNAL_NOTIFICATION_EMAIL`.
- Si dejás ambas keys vacías en desarrollo local, el servidor imprime el código y los emails en consola para que puedas probar igual.

### 6. MercadoPago (Usuarios de prueba)

El desafío requiere crear el link de pago desde un **usuario vendedor de prueba** y pagar con un **usuario comprador de prueba**:

1. Entrá a [MercadoPago Developers](https://www.mercadopago.com.ar/developers/panel) y creá una aplicación de **Checkout Pro**.
2. En **Cuentas de prueba**, creá **2 cuentas**:
   - **Vendedor de prueba**
   - **Comprador de prueba**
3. Iniciá sesión en MercadoPago Developers con el **vendedor de prueba**, creá una app y copiá su `Access Token` de prueba en `MP_ACCESS_TOKEN`.
4. Al llamar a `POST /api/order?productId={id}`, abrí la `url` devuelta en una ventana de incógnito e iniciá sesión con el **comprador de prueba** usando las [tarjetas de prueba de MercadoPago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards).
5. Cuando el proyecto esté deployado en **Vercel** (HTTPS), MercadoPago enviará automáticamente la notificación al `notification_url` (`https://tu-api.vercel.app/api/ipn/mercadopago`).

---

## Desarrollo local y Deploy en Vercel

```bash
yarn dev
```

Para subir a Vercel:

1. Subí este repositorio a GitHub.
2. Importalo en [Vercel](https://vercel.com/).
3. Cargá todas las variables de `.env.example` en **Settings -> Environment Variables** (asegurate de poner `API_BASE_URL=https://tu-api.vercel.app` para que MercadoPago reciba el `notification_url` HTTPS).
4. Desplegá y probá `GET https://tu-api.vercel.app/api/health`.
