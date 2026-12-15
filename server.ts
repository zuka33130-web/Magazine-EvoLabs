import fs from 'fs';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { initializeApp, cert, getApps, getApp, type App as FirebaseAdminApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { EVO_PRICING } from './src/data/evoPricing.ts';
import {
  amountToMinorUnits,
  handleGetOrderAuthorized,
  processMercadoPagoWebhook,
  validateOrderAgainstCatalog,
} from './src/server/mercadoPagoHandlers.ts';
import { createFirestoreOrderStore } from './src/server/firestorePaymentStore.ts';
import { handleLiveScanRequest } from './src/server/liveScanHandler.ts';
import { handleArchiveReserveRequest } from './src/server/archiveReserveHandler.ts';

function loadFirebaseAppletConfig(): { projectId: string; firestoreDatabaseId: string } {
  const defaults = {
    projectId: 'gen-lang-client-0109963225',
    firestoreDatabaseId: 'ai-studio-magazineevolabs-eba26dde-e6cc-480f-ae84-3c4091de114d',
  };
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      projectId: parsed.projectId || defaults.projectId,
      firestoreDatabaseId: parsed.firestoreDatabaseId || defaults.firestoreDatabaseId,
    };
  } catch {
    return defaults;
  }
}

const appletConfig = loadFirebaseAppletConfig();

let adminApp: FirebaseAdminApp;
if (getApps().length > 0) {
  adminApp = getApp();
} else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const projectId = serviceAccount.project_id || appletConfig.projectId;
  adminApp = initializeApp({
    credential: cert(serviceAccount),
    projectId,
    storageBucket: `${projectId}.firebasestorage.app`,
  });
} else {
  adminApp = initializeApp({
    projectId: appletConfig.projectId,
    storageBucket: `${appletConfig.projectId}.firebasestorage.app`,
  });
}

const db = getFirestore(adminApp, appletConfig.firestoreDatabaseId);
const adminAuth = getAuth(adminApp);
const paymentStore = createFirestoreOrderStore(db);

export interface EvoAppRuntime {
  app: express.Express;
  httpServer: http.Server;
}

/** Construye la misma app para Node tradicional y funciones serverless, sin abrir puertos. */
export async function createApp(): Promise<EvoAppRuntime> {
  if (process.env.NODE_ENV === 'production' && !process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim()) {
    console.error('[CONFIGURATION_ERROR] MERCADOPAGO_WEBHOOK_SECRET is mandatory in production. Payment webhooks will be rejected.');
  }

  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json());

  // Estado operativo no sensible: jamás afirma validación física ni expone credenciales.
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      status: 'ok',
      service: 'evo-labs-preview',
      runtime: 'node',
      capabilities: {
        mercadoPagoCheckout: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()),
        mercadoPagoWebhook: Boolean(process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim()),
        firebaseAdminCredentials: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()),
      },
      physicalWindowsHardwareValidated: false,
    });
  });

  // Unified hardware live-scan JSON route for both dev & production
  app.get('/api/telemetry/live-scan', (req, res) => {
    void handleLiveScanRequest(req, res);
  });

  // Read-only technical reserve inspection. Recovery remains an explicit local CLI operation.
  app.get('/api/education/archive-reserve', handleArchiveReserveRequest);

  // API: Create Checkout Order
  app.post('/api/checkout/create', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: missing token' });
      }
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await adminAuth.verifyIdToken(token);
      const uid = decodedToken.uid;

      const { productId, selectedItems } = req.body;
      if (!productId) {
        return res.status(400).json({ error: 'Missing productId' });
      }

      const product = Object.values(EVO_PRICING).find((p) => p.id === productId);
      if (!product) {
        return res.status(400).json({ error: 'Invalid productId' });
      }

      const cleanedItems = Array.isArray(selectedItems) ? selectedItems.map(String) : [];
      const amount = product.price;
      const currency = product.currency || 'USD';
      const catalogError = validateOrderAgainstCatalog({
        uid,
        productId: product.id,
        selectedItems: cleanedItems,
        amount,
        currency,
        provider: 'mercadopago',
      });
      if (catalogError) {
        return res.status(400).json({ error: 'INVALID_ORDER_SELECTION', code: catalogError });
      }

      const orderRef = db.collection('orders').doc();
      const orderId = orderRef.id;

      const rawBaseUrl = process.env.PUBLIC_BASE_URL;
      if (!rawBaseUrl || rawBaseUrl.trim() === '' || rawBaseUrl.includes('localhost') || rawBaseUrl.includes('127.0.0.1')) {
        return res.status(500).json({ error: 'PUBLIC_BASE_URL missing' });
      }
      const baseUrl = rawBaseUrl.trim().replace(/\/$/, '');

      if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
        return res.status(500).json({ error: 'MERCADOPAGO_ACCESS_TOKEN is not configured' });
      }

      const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,
        },
        body: JSON.stringify({
          items: [
            {
              title: product.name,
              quantity: 1,
              unit_price: Number(amount),
              currency_id: currency,
            },
          ],
          external_reference: orderId,
          notification_url: `${baseUrl}/api/webhook/mercadopago`,
          back_urls: {
            success: `${baseUrl}/payment/success?order_id=${encodeURIComponent(orderId)}`,
            failure: `${baseUrl}/payment/failure?order_id=${encodeURIComponent(orderId)}`,
            pending: `${baseUrl}/payment/pending?order_id=${encodeURIComponent(orderId)}`,
          },
          auto_return: 'approved',
        }),
      });

      const mpData = await mpRes.json();
      if (!mpRes.ok) {
        console.error('MercadoPago error:', mpData);
        return res.status(500).json({ error: mpData.message || 'Failed to create MercadoPago preference' });
      }

      const preferenceId = mpData.id;
      const initPoint = mpData.init_point || mpData.sandbox_init_point;

      const orderData = {
        orderId,
        uid,
        productId: product.id,
        productName: product.name,
        selectedItems: cleanedItems,
        amount,
        currency,
        provider: 'mercadopago',
        status: 'PENDING',
        entitlementStatus: 'NONE',
        amountMinorUnits: amountToMinorUnits(amount),
        providerPreferenceId: preferenceId,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      await orderRef.set(orderData);

      return res.json({
        success: true,
        orderId,
        checkout_url: initPoint,
        amount,
        currency,
      });
    } catch (err: any) {
      console.error('Checkout create error:', err);
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  // API: Mercado Pago Webhook (strict server verification)
  app.post('/api/webhook/mercadopago', async (req, res) => {
    try {
      const result = await processMercadoPagoWebhook({
        req,
        store: paymentStore,
        accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
        webhookSecret: process.env.MERCADOPAGO_WEBHOOK_SECRET,
      });
      return res.status(result.statusCode).json(result.payload);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Internal webhook error' });
    }
  });

  // API: Authenticated Order Status
  app.get('/api/orders/:orderId', async (req, res) => {
    try {
      const result = await handleGetOrderAuthorized({
        orderId: req.params.orderId,
        authorizationHeader: req.headers.authorization,
        authVerifier: {
          async verifyIdToken(token: string) {
            const decoded = await adminAuth.verifyIdToken(token);
            return {
              uid: decoded.uid,
              role: typeof decoded.role === 'string' ? decoded.role : undefined,
            };
          },
        },
        store: {
          async getOrder(orderId: string) {
            const snap = await db.collection('orders').doc(orderId).get();
            return snap.exists ? (snap.data() as Record<string, any>) : null;
          },
        },
      });
      return res.status(result.statusCode).json(result.payload);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  // Guarantee /api/* never silently returns HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API_ROUTE_NOT_FOUND' });
  });

  // Frontend serving: static assets in production, Vite middleware in development
  if (process.env.NODE_ENV === 'production') {
    const staticDir = fs.existsSync(path.resolve(process.cwd(), 'dist'))
      ? path.resolve(process.cwd(), 'dist')
      : path.resolve(process.cwd(), 'build');
    app.use(express.static(staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.resolve(staticDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use('/components', (req, res, next) => {
      req.url = '/src/components' + req.url;
      vite.middlewares(req, res, next);
    });
    app.use(vite.middlewares);
  }

  return { app, httpServer };
}

export async function startServer(): Promise<http.Server> {
  const rawPort = process.env.PORT?.trim();
  const PORT = rawPort ? Number(rawPort) : 3000;
  if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) {
    throw new Error(`INVALID_PORT: ${rawPort}`);
  }
  const { httpServer } = await createApp();
  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, '0.0.0.0', () => {
      httpServer.off('error', reject);
      const boundAddress = httpServer.address();
      const boundPort = typeof boundAddress === 'object' && boundAddress ? boundAddress.port : PORT;
      console.log(`EVO LABS Commerce Core running on http://0.0.0.0:${boundPort}`);
      resolve();
    });
  });
  return httpServer;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const modulePath = fileURLToPath(import.meta.url);
if (invokedPath && path.resolve(invokedPath) === path.resolve(modulePath)) {
  void startServer();
}
