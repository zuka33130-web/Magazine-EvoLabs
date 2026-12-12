import fs from 'fs';
import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initializeApp, cert, getApps, getApp, type App as FirebaseAdminApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { EVO_PRICING } from './src/data/evoPricing.ts';
import { CANONICAL_TOMES } from './src/data/evoCatalog.ts';
import {
  handleGetOrderAuthorized,
  processMercadoPagoWebhook,
  type OrderStoreAdapter,
} from './src/server/mercadoPagoHandlers.ts';
import { handleLiveScanRequest } from './src/server/liveScanHandler.ts';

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

async function startServer() {
  const app = express();
  app.use(express.json());

  // Unified hardware live-scan JSON route for both dev & production
  app.get('/api/telemetry/live-scan', (req, res) => {
    void handleLiveScanRequest(req, res);
  });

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
      const validTomeIds = CANONICAL_TOMES.map((t) => t.id);

      if (product.selectionRule?.type === 'TOMES') {
        const exactCount = product.selectionRule.exact;
        if (cleanedItems.length !== exactCount) {
          return res.status(400).json({ error: `DENIED: Product requires exactly ${exactCount} items` });
        }
        for (const item of cleanedItems) {
          if (!validTomeIds.includes(item)) {
            return res.status(400).json({ error: `DENIED: Invalid tome id ${item}` });
          }
        }
        if (new Set(cleanedItems).size !== cleanedItems.length) {
          return res.status(400).json({ error: 'DENIED: Duplicate items not allowed' });
        }
      } else if (product.purchaseType === 'TOMO') {
        if (cleanedItems.length !== 1 || !validTomeIds.includes(cleanedItems[0])) {
          return res.status(400).json({ error: 'DENIED: Single tome purchase requires 1 valid tome id' });
        }
      }

      const amount = product.price;
      const currency = product.currency || 'USD';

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
        store: {
          async getOrder(orderId: string) {
            const snap = await db.collection('orders').doc(orderId).get();
            return snap.exists ? (snap.data() as Record<string, any>) : null;
          },
          async updateOrder(orderId: string, data: Record<string, any>) {
            await db.collection('orders').doc(orderId).update({
              ...data,
              updatedAt: FieldValue.serverTimestamp(),
            });
          },
          async grantEntitlements({
            uid,
            orderId,
            productId,
            entitlementType,
            selectedItems,
            planId,
            expiresAt,
          }) {
            const batch = db.batch();
            const product = Object.values(EVO_PRICING).find((p) => p.id === productId);
            const resolvedType = product?.entitlementType || entitlementType || 'TOMO';

            if (resolvedType === 'TOMO_PACK' || resolvedType === 'TOMO') {
              for (const tomeId of selectedItems) {
                const paddedId = String(tomeId).replace(/^tomo-?/i, '').padStart(2, '0');
                const entRef = db.collection('entitlements').doc(`${uid}_TOMO_${paddedId}`);
                batch.set(
                  entRef,
                  {
                    uid,
                    type: 'TOMO',
                    targetId: paddedId,
                    productId,
                    source: 'mercadopago',
                    orderId,
                    status: 'active',
                    expiresAt: null,
                    grantedAt: FieldValue.serverTimestamp(),
                  },
                  { merge: true }
                );
              }
            } else if (resolvedType === 'PLAN_FULL' || resolvedType === 'LIFETIME') {
              const docKey = resolvedType === 'LIFETIME' ? 'LIFETIME' : 'PLAN_FULL';
              const entRef = db.collection('entitlements').doc(`${uid}_${docKey}`);
              batch.set(
                entRef,
                {
                  uid,
                  type: resolvedType,
                  planId,
                  productId,
                  source: 'mercadopago',
                  orderId,
                  status: 'active',
                  expiresAt,
                  grantedAt: FieldValue.serverTimestamp(),
                },
                { merge: true }
              );
            }
            await batch.commit();
          },
        },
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

  const PORT = process.env.PORT || 3000;
  const httpServer = http.createServer(app);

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

  httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`EVO LABS Commerce Core running on http://localhost:${PORT}`);
  });
}

startServer();
