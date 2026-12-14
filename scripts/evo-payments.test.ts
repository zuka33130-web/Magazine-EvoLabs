import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import type { Firestore } from 'firebase-admin/firestore';
import {
  MERCADO_PAGO_AMOUNT_TOLERANCE_MINOR_UNITS,
  amountToMinorUnits,
  processMercadoPagoWebhook,
  verifyMercadoPagoWebhookSignature,
  type MercadoPagoPaymentInfo,
} from '../src/server/mercadoPagoHandlers.ts';
import { createFirestoreOrderStore } from '../src/server/firestorePaymentStore.ts';
import { computeUserEntitlements } from '../src/auth/evoEntitlements.ts';

const SECRET = 'test-only-webhook-secret';
const NOW = new Date('2026-12-12T12:00:00.000Z');

type Row = Record<string, any>;
type Ref = { collection: string; id: string };

const clone = <T>(value: T): T => structuredClone(value);

/** Doble transaccional de prueba: aplica rollback real sobre el estado visible si algo falla. */
function createFakeFirestore(initial: Record<string, Record<string, Row>>) {
  let state = clone(initial);
  let failNextCommit = false;
  let transactions = 0;
  let version = 0;
  let heldCommit: Promise<void> | null = null;
  let pendingCommitEntered: (() => void) | null = null;

  const dataAt = (root: Record<string, Record<string, Row>>, ref: Ref) => root[ref.collection]?.[ref.id];
  const resolveTransforms = (value: any, previous?: any): any => {
    if (value?.constructor?.name === 'ServerTimestampTransform') return NOW.toISOString();
    if (value?.constructor?.name === 'NumericIncrementTransform') return (Number(previous) || 0) + value.operand;
    if (Array.isArray(value)) return value.map((item) => resolveTransforms(item));
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, resolveTransforms(item, previous?.[key])])
      );
    }
    return value;
  };
  const docSnapshot = (root: Record<string, Record<string, Row>>, ref: Ref) => {
    const row = dataAt(root, ref);
    return { id: ref.id, ref, exists: Boolean(row), data: () => (row ? clone(row) : undefined) };
  };
  const makeRef = (collection: string, id: string): Ref => {
    const ref = { collection, id };
    return Object.assign(ref, { get: async () => docSnapshot(state, ref) });
  };

  const db = {
    collection(collection: string) {
      return {
        doc(id: string) {
          return makeRef(collection, id);
        },
        where(field: string, op: string, expected: unknown) {
          assert.equal(op, '==');
          return { __query: true, collection, field, expected };
        },
      };
    },
    async runTransaction<T>(callback: (tx: any) => Promise<T>): Promise<T> {
      for (let attempt = 0; attempt < 6; attempt++) {
      transactions++;
      const baseVersion = version;
      const working = clone(state);
      const tx = {
        async get(target: any) {
          if (target?.__query) {
            const docs = Object.entries(working[target.collection] || {})
              .filter(([, row]) => row[target.field] === target.expected)
              .map(([id]) => docSnapshot(working, makeRef(target.collection, id)));
            return { docs };
          }
          return docSnapshot(working, target as Ref);
        },
        set(ref: Ref, value: Row, options?: { merge?: boolean }) {
          const previous = dataAt(working, ref) || {};
          const next = options?.merge ? { ...previous, ...value } : value;
          working[ref.collection] ||= {};
          working[ref.collection][ref.id] = resolveTransforms(next, previous);
        },
        update(ref: Ref, value: Row) {
          const previous = dataAt(working, ref);
          if (!previous) throw new Error('NO_DOCUMENT');
          working[ref.collection][ref.id] = resolveTransforms({ ...previous, ...value }, previous);
        },
      };
      try {
        const result = await callback(tx);
      const gate = heldCommit;
      heldCommit = null;
      if (gate) {
        pendingCommitEntered?.();
        await gate;
      }
        if (failNextCommit) {
          failNextCommit = false;
          throw new Error('INJECTED_COMMIT_FAILURE');
        }
        // Firestore reintenta el callback completo si otro writer cambió los docs leídos.
        if (version !== baseVersion) continue;
        state = working;
        version++;
        return result;
      } catch (error) {
        // `working` se descarta: orders, ledger y grants quedan en su estado anterior.
        throw error;
      }
      }
      throw new Error('INJECTED_TRANSACTION_CONTENTION_EXHAUSTED');
    },
  };

  return {
    db: db as unknown as Firestore,
    rows: (collection: string) => Object.values(state[collection] || {}).map(clone),
    order: (id: string) => clone(state.orders[id]),
    failNextCommit: () => { failNextCommit = true; },
    holdNextCommit: () => {
      let release!: () => void;
      let markEntered!: () => void;
      const entered = new Promise<void>((resolve) => { markEntered = resolve; });
      heldCommit = new Promise<void>((resolve) => { release = resolve; });
      pendingCommitEntered = () => {
        pendingCommitEntered = null;
        markEntered();
      };
      return { entered, release };
    },
    transactionCount: () => transactions,
  };
}

function makeOrder(overrides: Row = {}): Row {
  return {
    uid: 'user-1',
    productId: 'single-tomo',
    selectedItems: ['01'],
    amount: 19.9,
    currency: 'USD',
    provider: 'mercadopago',
    status: 'PENDING',
    entitlementStatus: 'NONE',
    ...overrides,
  };
}

function signedRequest(paymentId: string, secret = SECRET): any {
  const ts = '1765579200';
  const requestId = `req-${paymentId}`;
  const manifest = `id:${paymentId};request-id:${requestId};ts:${ts};`;
  const signature = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return {
    headers: { 'x-signature': `ts=${ts},v1=${signature}`, 'x-request-id': requestId },
    query: {},
    body: { type: 'payment', data: { id: paymentId } },
  };
}

function payment(overrides: Partial<MercadoPagoPaymentInfo> = {}): MercadoPagoPaymentInfo {
  return {
    id: '10001',
    status: 'approved',
    external_reference: 'order-1',
    transaction_amount: 19.9,
    currency_id: 'USD',
    date_approved: '2026-12-12T11:59:00.000Z',
    ...overrides,
  };
}

function fetchPayment(info: MercadoPagoPaymentInfo): typeof fetch {
  return (async () => new Response(JSON.stringify(info), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })) as typeof fetch;
}

function entitlementsFor(fake: ReturnType<typeof createFakeFirestore>, now = NOW) {
  return computeUserEntitlements({
    isAuthenticated: true,
    emailVerified: true,
    isOwner: false,
    docs: fake.rows('entitlements'),
    now,
  });
}

test('HMAC, configuración y frontera Firestore/gRPC fallan cerrado; parámetros del navegador no conceden acceso', async () => {
  // GHSA-m9gg-hp2v-232j / GHSA-f596-whhp-79r4 affect gRPC server-side auth/error
  // handlers. The commerce backend must stay on patched client gRPC and must never
  // introduce the vulnerable server authentication surface without a new review.
  const gaxRequire = createRequire(path.resolve('node_modules/google-gax/package.json'));
  const grpcVersion = String(gaxRequire('@grpc/grpc-js/package.json').version);
  const [grpcMajor, grpcMinor, grpcPatch] = grpcVersion.split('.').map(Number);
  const grpcPatched = grpcMajor > 1 || (grpcMajor === 1 && (grpcMinor > 14 || (grpcMinor === 14 && grpcPatch >= 5) || (grpcMinor === 13 && grpcPatch >= 6)));
  assert.equal(grpcPatched, true, `firebase-admin/google-gax must resolve patched @grpc/grpc-js (got ${grpcVersion})`);
  const serverRoot = path.resolve('src/server');
  const serverModules = readdirSync(serverRoot, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map(entry => path.join(entry.parentPath, entry.name));
  for (const absolute of [path.resolve('server.ts'), ...serverModules]) {
    const file = path.relative(process.cwd(), absolute);
    const source = readFileSync(absolute, 'utf8');
    assert.doesNotMatch(source, /@grpc\/grpc-js|grpc-js-xds|\bServerCredentials\b|\bgetAuthContext\b|\brequireClientCertificate\b/, `${file} must not introduce the reviewed gRPC server surface`);
  }
  const fake = createFakeFirestore({ orders: { 'order-1': makeOrder() } });
  const store = createFirestoreOrderStore(fake.db);
  let fetchCalled = false;
  const fetchImpl = (async () => { fetchCalled = true; throw new Error('must not fetch'); }) as typeof fetch;
  const originalError = console.error;
  console.error = () => undefined;
  try {
    const missingSecret = await processMercadoPagoWebhook({
      req: signedRequest('10001'), store, accessToken: 'token', webhookSecret: '', fetchImpl,
    });
    assert.equal(missingSecret.statusCode, 503);
    assert.equal(missingSecret.payload.error, 'WEBHOOK_SECRET_NOT_CONFIGURED');
  } finally {
    console.error = originalError;
  }
  assert.equal(fetchCalled, false);

  const badSignature = await processMercadoPagoWebhook({
    req: signedRequest('10001', 'wrong-secret'),
    store, accessToken: 'token', webhookSecret: SECRET, fetchImpl,
  });
  assert.equal(badSignature.statusCode, 401);
  assert.equal(fetchCalled, false);

  const forged = await processMercadoPagoWebhook({
    req: { headers: {}, query: {}, body: { orderId: 'order-1', status: 'approved' } },
    store, accessToken: 'token', webhookSecret: SECRET, fetchImpl,
  });
  assert.equal(forged.statusCode, 400);
  assert.equal(fake.order('order-1').status, 'PENDING');
  assert.equal(fake.rows('entitlements').length, 0);
});

test('importes se comparan en centavos con tolerancia explícita cero, incluidos sobrepagos', async () => {
  assert.equal(MERCADO_PAGO_AMOUNT_TOLERANCE_MINOR_UNITS, 0);
  assert.equal(amountToMinorUnits(19.9), 1990);
  assert.equal(amountToMinorUnits('19.900'), 1990);
  assert.equal(amountToMinorUnits(19.901), null);

  for (const candidate of [
    payment({ transaction_amount: 19.91 }),
    payment({ transaction_amount: 19.89 }),
    payment({ currency_id: 'ARS' }),
  ]) {
    const fake = createFakeFirestore({ orders: { 'order-1': makeOrder() } });
    const result = await processMercadoPagoWebhook({
      req: signedRequest('10001'), store: createFirestoreOrderStore(fake.db), accessToken: 'token',
      webhookSecret: SECRET, fetchImpl: fetchPayment(candidate), now: () => NOW,
    });
    assert.equal(result.statusCode, 422);
    assert.equal(result.payload.error, 'PAYMENT_AMOUNT_OR_CURRENCY_MISMATCH');
    assert.equal(fake.order('order-1').status, 'PENDING');
    assert.equal(fake.rows('entitlements').length, 0);
  }
});

test('aprobación es atómica, reintento repara commit fallido y duplicado no extiende el plan', async () => {
  const fake = createFakeFirestore({
    orders: {
      'order-1': makeOrder({ productId: 'complete-1m', selectedItems: [], amount: 9.9 }),
    },
  });
  const store = createFirestoreOrderStore(fake.db);
  const mpPayment = payment({ transaction_amount: 9.9 });
  const invoke = (now: Date) => processMercadoPagoWebhook({
    req: signedRequest('10001'), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: fetchPayment(mpPayment), now: () => now,
  });

  const originalError = console.error;
  console.error = () => undefined;
  let failed: Awaited<ReturnType<typeof invoke>>;
  try {
    fake.failNextCommit();
    failed = await invoke(NOW);
  } finally {
    console.error = originalError;
  }
  assert.equal(failed!.statusCode, 500);
  assert.equal(failed!.payload.retryable, true);
  assert.equal(fake.order('order-1').status, 'PENDING');
  assert.equal(fake.rows('mercadoPagoPayments').length, 0);
  assert.equal(fake.rows('entitlements').length, 0);

  const retry = await invoke(new Date('2026-12-12T12:01:00.000Z'));
  assert.equal(retry.statusCode, 200);
  assert.equal(retry.payload.status, 'APPROVED');
  assert.equal(fake.order('order-1').entitlementStatus, 'ACTIVE');
  const firstGrant = fake.rows('entitlements')[0];
  assert.equal(firstGrant.status, 'active');
  assert.equal(firstGrant.expiresAt, '2027-01-12T11:59:00.000Z');

  // Mucho después, la misma notificación conserva el vencimiento original.
  const duplicate = await invoke(new Date('2026-12-20T12:00:00.000Z'));
  assert.equal(duplicate.statusCode, 200);
  assert.equal(duplicate.payload.idempotent, true);
  assert.equal(fake.rows('entitlements').length, 1);
  assert.equal(fake.rows('entitlements')[0].expiresAt, firstGrant.expiresAt);
});

test('una orden APPROVED histórica sin grants no sale por idempotencia: se repara en transacción', async () => {
  const fake = createFakeFirestore({
    orders: {
      'order-1': makeOrder({ status: 'APPROVED', providerPaymentId: '10001', entitlementStatus: 'NONE' }),
    },
  });
  const result = await processMercadoPagoWebhook({
    req: signedRequest('10001'), store: createFirestoreOrderStore(fake.db), accessToken: 'token',
    webhookSecret: SECRET, fetchImpl: fetchPayment(payment()), now: () => NOW,
  });
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.repaired, true);
  assert.equal(result.payload.idempotent, false);
  assert.equal(fake.order('order-1').entitlementStatus, 'ACTIVE');
  assert.deepEqual(entitlementsFor(fake).ownedTomes, ['01']);
});

test('refund y charged_back se procesan después de APPROVED y revocan sólo su compra', async () => {
  const fake = createFakeFirestore({
    orders: {
      'order-1': makeOrder({ productId: 'tomo-pack-3', selectedItems: ['01', '02', '03'], amount: 39.9 }),
      'order-2': makeOrder({ selectedItems: ['01'] }),
    },
  });
  const store = createFirestoreOrderStore(fake.db);
  const run = (id: string, info: MercadoPagoPaymentInfo) => processMercadoPagoWebhook({
    req: signedRequest(id), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: fetchPayment(info), now: () => NOW,
  });

  assert.equal((await run('10001', payment({ transaction_amount: 39.9 }))).statusCode, 200);
  assert.equal((await run('10002', payment({ id: '10002', external_reference: 'order-2' }))).statusCode, 200);
  assert.deepEqual(entitlementsFor(fake).ownedTomes, ['01', '02', '03']);
  assert.equal(fake.rows('entitlements').length, 4);

  const refunded = await run('10001', payment({ status: 'refunded', transaction_amount: 39.9 }));
  assert.equal(refunded.statusCode, 200);
  assert.equal(refunded.payload.status, 'REFUNDED');
  assert.equal(fake.order('order-1').status, 'REFUNDED');
  assert.equal(fake.order('order-1').entitlementStatus, 'REVOKED');
  // El tomo 01 permanece por order-2; 02 y 03 sólo pertenecían al pack reembolsado.
  assert.deepEqual(entitlementsFor(fake).ownedTomes, ['01']);
  assert.equal(fake.rows('entitlements').filter((row) => row.status === 'active').length, 1);

  const chargeback = await run('10002', payment({ id: '10002', external_reference: 'order-2', status: 'charged_back' }));
  assert.equal(chargeback.payload.status, 'CHARGED_BACK');
  assert.deepEqual(entitlementsFor(fake).ownedTomes, []);

  const repeatedRefund = await run('10001', payment({ status: 'refunded', transaction_amount: 39.9 }));
  assert.equal(repeatedRefund.payload.idempotent, true);
});

test('varios planes válidos conviven y reembolsar uno conserva el acceso del otro', async () => {
  const fake = createFakeFirestore({
    orders: {
      annual: makeOrder({ productId: 'complete-12m', selectedItems: [], amount: 79.9 }),
      monthly: makeOrder({ productId: 'complete-1m', selectedItems: [], amount: 9.9 }),
    },
  });
  const store = createFirestoreOrderStore(fake.db);
  const run = (id: string, reference: string, amount: number, status = 'approved') => processMercadoPagoWebhook({
    req: signedRequest(id), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: fetchPayment(payment({ id, external_reference: reference, transaction_amount: amount, status })),
    now: () => NOW,
  });
  await run('20001', 'annual', 79.9);
  // Compra mensual con aprobación posterior: vence después que el anual en este caso controlado.
  const originalFetch = fetchPayment(payment({ id: '20002', external_reference: 'monthly', transaction_amount: 9.9, date_approved: '2027-11-20T00:00:00.000Z' }));
  await processMercadoPagoWebhook({
    req: signedRequest('20002'), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: originalFetch, now: () => NOW,
  });
  const before = entitlementsFor(fake, new Date('2027-12-13T00:00:00.000Z'));
  assert.equal(before.hasCompleteAccess, true);
  assert.equal(before.plan, 'COMPLETE_MONTHLY');

  await run('20002', 'monthly', 9.9, 'refunded');
  const after = entitlementsFor(fake, NOW);
  assert.equal(after.hasCompleteAccess, true);
  assert.equal(after.plan, 'COMPLETE_ANNUAL');
  assert.equal(fake.rows('entitlements').filter((row) => row.status === 'active').length, 1);
});

test('valida correspondencia paymentId, orden, referencia, binding y estados pending/rejected', async () => {
  const fake = createFakeFirestore({ orders: { 'order-1': makeOrder() } });
  const store = createFirestoreOrderStore(fake.db);
  const invoke = (id: string, info: MercadoPagoPaymentInfo) => processMercadoPagoWebhook({
    req: signedRequest(id), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: fetchPayment(info), now: () => NOW,
  });

  assert.equal((await invoke('10001', payment({ id: '99999' }))).payload.error, 'PAYMENT_ID_MISMATCH');
  assert.equal((await invoke('10001', payment({ external_reference: 'missing' }))).statusCode, 404);
  assert.equal((await invoke('10001', payment({ status: 'in_process' }))).payload.status, 'PENDING');
  assert.equal(fake.order('order-1').providerPaymentId, '10001');
  assert.equal((await invoke('10002', payment({ id: '10002', status: 'approved' }))).statusCode, 409);
  assert.equal((await invoke('10001', payment({ status: 'rejected' }))).payload.status, 'REJECTED');
  assert.equal(fake.rows('entitlements').length, 0);
});

test('helper HMAC usa manifest exacto y compara digest de forma segura', () => {
  const req = signedRequest('123456');
  const signatureHeader = req.headers['x-signature'];
  assert.deepEqual(verifyMercadoPagoWebhookSignature({
    signatureHeader, requestIdHeader: 'req-123456', dataId: '123456', secret: SECRET,
  }), { valid: true });
  assert.equal(verifyMercadoPagoWebhookSignature({
    signatureHeader, requestIdHeader: 'req-other', dataId: '123456', secret: SECRET,
  }).valid, false);
});

test('carrera aprobación/reembolso: si refund confirma primero, approved atrasado no reactiva la compra', async () => {
  const fake = createFakeFirestore({ orders: { 'order-1': makeOrder() } });
  const store = createFirestoreOrderStore(fake.db);
  const invoke = (status: string) => processMercadoPagoWebhook({
    req: signedRequest('10001'), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: fetchPayment(payment({ status })), now: () => NOW,
  });

  const gate = fake.holdNextCommit();
  const approvalPromise = invoke('approved');
  await gate.entered; // approved ya leyó PENDING, pero aún no hizo commit.

  const refunded = await invoke('refunded');
  gate.release();
  const approved = await approvalPromise;

  assert.equal(refunded.statusCode, 200);
  assert.equal(refunded.payload.status, 'REFUNDED');
  assert.equal(approved.statusCode, 409);
  assert.equal(approved.payload.error, 'TERMINAL_PAYMENT_REGRESSION');
  assert.equal(fake.order('order-1').status, 'REFUNDED');
  assert.equal(fake.order('order-1').entitlementStatus, 'NONE'); // jamás llegó a existir un grant
  assert.equal(fake.rows('entitlements').filter((row) => row.status === 'active').length, 0);
  assert.ok(fake.transactionCount() >= 3, 'la transacción en conflicto debió reintentarse');
});

test('carrera aprobación/reembolso: si approved confirma primero, refund relee APPROVED y revoca', async () => {
  const fake = createFakeFirestore({ orders: { 'order-1': makeOrder() } });
  const store = createFirestoreOrderStore(fake.db);
  const invoke = (status: string) => processMercadoPagoWebhook({
    req: signedRequest('10001'), store, accessToken: 'token', webhookSecret: SECRET,
    fetchImpl: fetchPayment(payment({ status })), now: () => NOW,
  });

  const gate = fake.holdNextCommit();
  const refundPromise = invoke('refunded');
  await gate.entered; // refund calculó NONE sobre PENDING; debe recalcular REVOKE al reintentar.

  const approved = await invoke('approved');
  gate.release();
  const refunded = await refundPromise;

  assert.equal(approved.statusCode, 200);
  assert.equal(refunded.statusCode, 200);
  assert.equal(refunded.payload.status, 'REFUNDED');
  assert.equal(fake.order('order-1').status, 'REFUNDED');
  assert.equal(fake.order('order-1').entitlementStatus, 'REVOKED');
  assert.equal(fake.rows('entitlements').length, 1);
  assert.equal(fake.rows('entitlements')[0].status, 'revoked');
  assert.deepEqual(entitlementsFor(fake).ownedTomes, []);
});
