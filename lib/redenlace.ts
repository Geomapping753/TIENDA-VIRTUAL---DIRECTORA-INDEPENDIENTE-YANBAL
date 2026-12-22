type TokenResponse = { access_token?: string; expires_in?: number };
type QrResponse = { success?: boolean; message?: string; data?: { numeroReferencia?: string; estado?: string; fechaExpiracion?: string; monto?: number; qr?: string } };

function settings() {
  const baseUrl = process.env.REDENLACE_API_BASE_URL?.replace(/\/$/, "");
  const basic = process.env.REDENLACE_BASIC_AUTH?.trim();
  const clientId = process.env.REDENLACE_CLIENT_ID?.trim();
  const webhookSecret = process.env.REDENLACE_WEBHOOK_SECRET?.trim();
  if (!baseUrl || !basic || !clientId || !webhookSecret) return null;
  const basicValue = basic.startsWith("Basic ") ? basic : `Basic ${basic.includes(":") ? Buffer.from(basic).toString("base64") : basic}`;
  return { baseUrl, basicValue, clientId, webhookSecret };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(config: NonNullable<ReturnType<typeof settings>>) {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.value;
  const response = await fetch(`${config.baseUrl}/oauth-client-credentials/access-token?grant_type=client_credentials`, {
    method: "POST",
    headers: { Authorization: config.basicValue, "Content-Type": "application/x-www-form-urlencoded" },
    body: "",
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("No se pudo autenticar con Red Enlace.");
  const data = await response.json() as TokenResponse;
  if (!data.access_token) throw new Error("Red Enlace no devolvió un token válido.");
  cachedToken = { value: data.access_token, expiresAt: Date.now() + Math.max(60, Number(data.expires_in || 3600)) * 1000 };
  return data.access_token;
}

export async function createRedEnlaceQr(input: {
  amount: number;
  reference: string;
  consultantEstablishmentId: string;
  consultantEstablishmentName: string;
  webhookUrl: string;
}) {
  const config = settings();
  if (!config) return { configured: false as const };
  const token = await accessToken(config);
  const secret = config.webhookSecret;
  const establishmentId = Number(input.consultantEstablishmentId);
  if (!Number.isSafeInteger(establishmentId) || establishmentId <= 0) throw new Error("El ID de establecimiento debe ser un entero válido de ATC.");
  const response = await fetch(`${config.baseUrl}/qr/simple/v2/generate`, {
    method: "POST",
    headers: { access_token: token, client_id: config.clientId, "Content-Type": "application/json" },
    body: JSON.stringify({
      glosa: `Pedido Yanbal ${input.reference}`.slice(0, 80),
      moneda: "BOB",
      monto: Number(input.amount.toFixed(2)),
      numeroReferencia: input.reference,
      vigencia: 900,
      idEstablecimiento: establishmentId,
      nombreEstablecimiento: input.consultantEstablishmentName,
      webhook: { url: input.webhookUrl, key: "x-yanbal-hook", value: secret },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error("Red Enlace rechazó la generación del QR. Verifica el establecimiento y las credenciales habilitadas.");
  const payload = await response.json() as QrResponse;
  const data = payload.data;
  if (!payload.success || !data?.numeroReferencia || !data.qr || Number(data.monto) !== Number(input.amount.toFixed(2))) {
    throw new Error("La respuesta de Red Enlace no coincide con el importe solicitado.");
  }
  return { configured: true as const, reference: data.numeroReferencia, qr: data.qr, expiresAt: data.fechaExpiracion || null };
}

export function hasRedEnlaceConfig() {
  return Boolean(settings());
}
