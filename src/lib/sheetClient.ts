import {
  DEFAULT_LEADS_WEBHOOK_URL,
  EDIT_SHEET_CSV_URL,
  EDIT_SHEET_GVIZ_URL,
  EDIT_SHEET_ID,
  isAppsScriptUrl,
  parseCatalogCsv,
  parseSiteSettingsCsv,
  type CatalogItem,
  type LeadRecord,
  type SiteSettingsPatch,
} from '../utils/sheets';

export const CLIENT_DEFAULT_WEBHOOK_URL = (
  import.meta.env.VITE_LEADS_WEBHOOK_URL || DEFAULT_LEADS_WEBHOOK_URL
).trim();

/**
 * Prefixes root-relative /assets/... URLs with Vite's BASE_URL so images work
 * identically on "/" (custom domain / dev) and "/genpodryad/" (GitHub Pages subpath).
 */
export function withBase(src: string): string {
  if (!src || !src.startsWith('/assets/')) return src;
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}${src.slice(1)}`;
}

export interface CatalogSyncPayload {
  items?: CatalogItem[];
  siteSettings?: SiteSettingsPatch;
  settingsFound?: boolean;
  source?: 'google-sheets' | 'fallback';
  updatedAt?: string;
  error?: string;
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json');
}

async function fetchTextWithTimeout(url: string, timeoutMs = 8000): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchDirectSettingsFromSheet(): Promise<{
  siteSettings: SiteSettingsPatch;
  settingsFound: boolean;
}> {
  const candidates = ['Настройки', 'Контент', 'Сайт'];
  const ts = Date.now();
  for (const sheetName of candidates) {
    try {
      const url = `https://docs.google.com/spreadsheets/d/${EDIT_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}&_ts=${ts}`;
      const csv = await fetchTextWithTimeout(url, 5000);
      const parsed = parseSiteSettingsCsv(csv);
      if (Object.keys(parsed).length > 0) {
        return { siteSettings: parsed, settingsFound: true };
      }
    } catch {
      // Optional settings tab not present or unreachable
    }
  }
  return { siteSettings: {}, settingsFound: false };
}

async function fetchDirectCatalogFromSheet(): Promise<CatalogSyncPayload> {
  const ts = Date.now();
  const urls = [
    `${EDIT_SHEET_GVIZ_URL}&_ts=${ts}`,
    `${EDIT_SHEET_CSV_URL}&_ts=${ts}`,
  ];
  let lastError = 'Не удалось загрузить Google Таблицу';

  for (const url of urls) {
    try {
      const csv = await fetchTextWithTimeout(url, 8000);
      const items = parseCatalogCsv(csv);
      if (items.length > 0) {
        const { siteSettings, settingsFound } = await fetchDirectSettingsFromSheet();
        return {
          items,
          siteSettings,
          settingsFound,
          source: 'google-sheets',
          updatedAt: new Date().toISOString(),
        };
      }
      lastError = 'Таблица не содержит заполненных позиций с ценами';
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Ошибка загрузки таблицы';
    }
  }

  throw new Error(lastError);
}

/**
 * Loads live prices and optional settings from /api/catalog when a Node server is present,
 * and seamlessly falls back to reading Google Sheet #1 directly in the browser on static
 * hosts like Netlify Drop.
 */
export async function fetchCatalogWithFallback(force = false): Promise<CatalogSyncPayload> {
  try {
    const res = await fetch(`/api/catalog${force ? '?force=1' : ''}`, {
      cache: 'no-store',
    });
    if (res.ok && isJsonResponse(res)) {
      return (await res.json()) as CatalogSyncPayload;
    }
  } catch {
    // Static host or offline proxy — try direct Google Sheets CSV below
  }

  return await fetchDirectCatalogFromSheet();
}

function resolveClientWebhook(customWebhook?: string): string {
  const custom = String(customWebhook || '').trim();
  if (isAppsScriptUrl(custom)) return custom;
  if (isAppsScriptUrl(CLIENT_DEFAULT_WEBHOOK_URL)) return CLIENT_DEFAULT_WEBHOOK_URL;
  return '';
}

/**
 * Submits a lead to /api/leads when running with server.ts, or directly to Google Apps Script
 * using mode:'no-cors' (text/plain JSON payload) when hosted statically on Netlify Drop.
 */
export async function submitLeadWithFallback(
  lead: LeadRecord,
  customWebhook?: string
): Promise<{ forwarded: boolean }> {
  try {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...lead,
        webhookUrl: customWebhook || CLIENT_DEFAULT_WEBHOOK_URL || '',
      }),
    });
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as { forwarded?: boolean };
      return { forwarded: Boolean(data.forwarded) };
    }
  } catch {
    // Fall through to direct browser submission for static hosts
  }

  const webhook = resolveClientWebhook(customWebhook);
  if (!webhook) return { forwarded: false };

  try {
    await fetch(webhook, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        date: lead.date,
        name: lead.name,
        phone: lead.phone,
        service: lead.service,
        details: lead.details,
        source: lead.source,
        status: lead.status,
      }),
    });
    return { forwarded: true };
  } catch {
    return { forwarded: false };
  }
}

/**
 * Tests Apps Script webhook connectivity via /api/leads/test when available,
 * or sends a direct no-cors probe on static hosting (Netlify Drop).
 */
export async function testWebhookWithFallback(
  customWebhook?: string
): Promise<{ ok: boolean; msg: string }> {
  const trimmed = String(customWebhook || '').trim();
  try {
    const res = await fetch('/api/leads/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhookUrl: trimmed }),
    });
    if (isJsonResponse(res)) {
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        return {
          ok: true,
          msg: 'Связь с Таблицей №2 работает! Тестовый запрос принят (строка не добавлена).',
        };
      }
      return {
        ok: false,
        msg: data.error || `Ошибка HTTP ${res.status}`,
      };
    }
  } catch {
    // Fall through to static hosting check
  }

  const webhook = resolveClientWebhook(trimmed);
  if (!webhook) {
    return {
      ok: false,
      msg: 'Вставьте корректный URL веб-приложения Google Apps Script (https://script.google.com/macros/s/.../exec).',
    };
  }

  try {
    await fetch(webhook, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ test: true }),
    });
    return {
      ok: true,
      msg: 'Тестовый запрос отправлен напрямую (статический хостинг). Поскольку браузер скрывает ответ другого домена, дополнительно отправьте пробную заявку с сайта и проверьте, что она появилась в Таблице №2.',
    };
  } catch (err) {
    return {
      ok: false,
      msg: err instanceof Error ? err.message : 'Ошибка сети при проверке вебхука',
    };
  }
}
