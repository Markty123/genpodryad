import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CATALOG,
  DEFAULT_LEADS_WEBHOOK_URL,
  EDIT_SHEET_CSV_URL,
  EDIT_SHEET_ID,
  EDIT_SHEET_URL,
  LEADS_SHEET_URL,
  isAppsScriptUrl,
  parseCatalogCsv,
  parseSiteSettingsCsv,
  sanitizeTextField,
  type CatalogItem,
  type SiteSettingsPatch,
} from './src/utils/sheets.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const CACHE_TTL_MS = 60_000;

let catalogCache: {
  items: CatalogItem[];
  siteSettings: SiteSettingsPatch;
  settingsFound: boolean;
  updatedAt: string;
  source: 'google-sheets' | 'fallback';
  fetchedAt: number;
} | null = null;

async function fetchOptionalSiteSettings(): Promise<{
  siteSettings: SiteSettingsPatch;
  settingsFound: boolean;
}> {
  const candidates = ['Настройки', 'Контент', 'Сайт'];
  for (const sheetName of candidates) {
    try {
      const url = `https://docs.google.com/spreadsheets/d/${EDIT_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'GenpodryadCatalogSync/1.0' },
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const csv = await res.text();
      const parsed = parseSiteSettingsCsv(csv);
      if (Object.keys(parsed).length > 0) {
        return { siteSettings: parsed, settingsFound: true };
      }
    } catch {
      // Optional tab missing or unreachable; ignore quietly.
    }
  }
  return { siteSettings: {}, settingsFound: false };
}

async function fetchLiveCatalog(force = false): Promise<{
  items: CatalogItem[];
  siteSettings: SiteSettingsPatch;
  settingsFound: boolean;
  updatedAt: string;
  source: 'google-sheets' | 'fallback';
  sheetUrl: string;
  error?: string;
}> {
  const now = Date.now();
  if (!force && catalogCache && now - catalogCache.fetchedAt < CACHE_TTL_MS) {
    return {
      items: catalogCache.items,
      siteSettings: catalogCache.siteSettings,
      settingsFound: catalogCache.settingsFound,
      updatedAt: catalogCache.updatedAt,
      source: catalogCache.source,
      sheetUrl: EDIT_SHEET_URL,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(EDIT_SHEET_CSV_URL, {
      signal: controller.signal,
      headers: { 'User-Agent': 'GenpodryadCatalogSync/1.0' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const csv = await res.text();
    const parsed = parseCatalogCsv(csv);
    if (!parsed.length) {
      throw new Error('Таблица не содержит заполненных позиций с ценами');
    }

    const { siteSettings, settingsFound } = await fetchOptionalSiteSettings();
    const updatedAt = new Date().toISOString();
    catalogCache = {
      items: parsed,
      siteSettings,
      settingsFound,
      updatedAt,
      source: 'google-sheets',
      fetchedAt: now,
    };
    return {
      items: parsed,
      siteSettings,
      settingsFound,
      updatedAt,
      source: 'google-sheets',
      sheetUrl: EDIT_SHEET_URL,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ошибка загрузки таблицы';
    const items = catalogCache?.items ?? DEFAULT_CATALOG;
    const siteSettings = catalogCache?.siteSettings ?? {};
    const settingsFound = catalogCache?.settingsFound ?? false;
    const updatedAt = catalogCache?.updatedAt ?? new Date().toISOString();
    return {
      items,
      siteSettings,
      settingsFound,
      updatedAt,
      source: catalogCache?.source ?? 'fallback',
      sheetUrl: EDIT_SHEET_URL,
      error: message,
    };
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/config', (_req, res) => {
    const envWebhook = (process.env.LEADS_WEBHOOK_URL || '').trim() || DEFAULT_LEADS_WEBHOOK_URL;
    res.json({
      editSheetUrl: EDIT_SHEET_URL,
      leadsSheetUrl: LEADS_SHEET_URL,
      webhookConfigured: isAppsScriptUrl(envWebhook),
    });
  });

  app.get('/api/catalog', async (req, res) => {
    const force = req.query.force === '1';
    const data = await fetchLiveCatalog(force);
    res.json({
      items: data.items,
      siteSettings: data.siteSettings,
      settingsFound: data.settingsFound,
      count: data.items.length,
      updatedAt: data.updatedAt,
      source: data.source,
      sheetUrl: data.sheetUrl,
      ...(data.error ? { error: data.error } : {}),
    });
  });

  app.post('/api/leads/test', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const envWebhook = (process.env.LEADS_WEBHOOK_URL || '').trim() || DEFAULT_LEADS_WEBHOOK_URL;
    const rawWebhook = String(body.webhookUrl || '').trim();
    const candidateWebhook = isAppsScriptUrl(rawWebhook)
      ? rawWebhook
      : isAppsScriptUrl(envWebhook)
        ? envWebhook
        : '';

    if (!candidateWebhook) {
      res.status(400).json({
        ok: false,
        error: 'Вставьте корректный URL веб-приложения Google Apps Script (https://script.google.com/macros/s/.../exec)',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const hookRes = await fetch(candidateWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: true }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!hookRes.ok) {
        res.status(502).json({
          ok: false,
          error: `Google Apps Script ответил ошибкой HTTP ${hookRes.status}. Проверьте доступ «Все (Anyone)» при развёртывании.`,
        });
        return;
      }
      const contentType = hookRes.headers.get('content-type') || '';
      const rawText = await hookRes.text();
      if (contentType.includes('text/html') || /^\s*<!doctype|^\s*<html/i.test(rawText)) {
        res.status(502).json({
          ok: false,
          error:
            'Google вернул страницу входа вместо ответа скрипта. В развёртывании Apps Script выберите: У кого есть доступ → «Все» (Anyone).',
        });
        return;
      }
      try {
        const parsed = JSON.parse(rawText) as { ok?: boolean; error?: string };
        if (parsed.ok === false) {
          res.status(502).json({
            ok: false,
            error: parsed.error || 'Скрипт вернул ошибку ok: false',
          });
          return;
        }
      } catch {
        // Non-JSON plain text 200 OK is still acceptable for custom scripts
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Не удалось связаться с Google Apps Script',
      });
    }
  });

  app.post('/api/leads', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = sanitizeTextField(String(body.name || ''), 60);
    const phone = sanitizeTextField(String(body.phone || ''), 25);
    const service = sanitizeTextField(String(body.service || ''), 80);
    const details = sanitizeTextField(String(body.details || ''), 500);
    const source = sanitizeTextField(String(body.source || 'Сайт'), 60);
    const date =
      sanitizeTextField(String(body.date || ''), 40) ||
      new Date().toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    const status = 'Новая';

    if (!name || !phone) {
      res.status(400).json({ ok: false, error: 'Укажите имя и телефон' });
      return;
    }

    const envWebhook = (process.env.LEADS_WEBHOOK_URL || '').trim() || DEFAULT_LEADS_WEBHOOK_URL;
    const rawBodyWebhook = String(body.webhookUrl || '').trim();
    const candidateWebhook = isAppsScriptUrl(rawBodyWebhook)
      ? rawBodyWebhook
      : isAppsScriptUrl(envWebhook)
        ? envWebhook
        : '';

    let forwarded = false;
    let forwardError: string | undefined;

    if (candidateWebhook) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const hookRes = await fetch(candidateWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date, name, phone, service, details, source, status }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        const contentType = hookRes.headers.get('content-type') || '';
        if (hookRes.ok && !contentType.includes('text/html')) {
          forwarded = true;
        } else if (!hookRes.ok) {
          forwardError = `Webhook HTTP ${hookRes.status}`;
        } else {
          forwardError = 'Webhook требует доступ «Все» (Anyone)';
        }
      } catch (err) {
        forwardError = err instanceof Error ? err.message : 'Ошибка отправки в Google Таблицу';
      }
    }

    res.json({
      ok: true,
      forwarded,
      sheetUrl: LEADS_SHEET_URL,
      ...(forwardError ? { forwardError } : {}),
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    const publicAssets = path.resolve(__dirname, 'public');
    if (fs.existsSync(publicAssets)) {
      app.use(express.static(publicAssets));
    }
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Genpodryad server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
