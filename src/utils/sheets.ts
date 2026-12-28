export const EDIT_SHEET_ID = '130kX0AuWEHGjk__U-V6lATQGKYAXW_EU9j7wrSPY4nE';
export const EDIT_SHEET_GID = '1732797562';
export const EDIT_SHEET_URL = `https://docs.google.com/spreadsheets/d/${EDIT_SHEET_ID}/edit?gid=${EDIT_SHEET_GID}#gid=${EDIT_SHEET_GID}`;
export const EDIT_SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${EDIT_SHEET_ID}/export?format=csv&gid=${EDIT_SHEET_GID}`;
export const EDIT_SHEET_GVIZ_URL = `https://docs.google.com/spreadsheets/d/${EDIT_SHEET_ID}/gviz/tq?tqx=out:csv&gid=${EDIT_SHEET_GID}`;

export const LEADS_SHEET_ID = '1Txpy1vOF0VspPMzkiVXj9EixQ_SV8g1HsbTR19eC9no';
export const LEADS_SHEET_URL = `https://docs.google.com/spreadsheets/d/${LEADS_SHEET_ID}/edit?usp=sharing`;
export const LEADS_SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${LEADS_SHEET_ID}/export?format=csv`;
export const DEFAULT_LEADS_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbwzgWo3nu__3Tv5KjWf5FBQEChUb7tQGEdaZA1jcPP0FXYrLMcjLXQ7mzU9hZWpocM_3w/exec';

export const CATALOG_CATEGORIES = [
  'Все',
  'Щебень',
  'Песок',
  'ПГС и смеси',
  'Отсев',
  'Грунт',
] as const;

export type CatalogCategory = Exclude<(typeof CATALOG_CATEGORIES)[number], 'Все'>;

export const LEAD_STATUSES = ['Новая', 'В работе', 'Выполнена', 'Отмена'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface CatalogItem {
  id: string;
  cat: CatalogCategory;
  name: string;
  fr: string;
  price: number;
  unit: string;
  min: number;
  order: number;
}

export interface ObjectPhoto {
  id: string;
  src: string;
  caption: string;
  captionKz: string;
  order: number;
}

export interface LeadRecord {
  id: string;
  date: string;
  name: string;
  phone: string;
  service: string;
  details: string;
  source: string;
  status: LeadStatus;
}

/**
 * Default catalog synchronized with the live Google Sheet #1 ("Все", gid=1732797562).
 */
export const DEFAULT_CATALOG: CatalogItem[] = [
  { id: 'm0', cat: 'Щебень', name: 'Щебень', fr: '5–10 мм', price: 8730, unit: 'м³', min: 5, order: 0 },
  { id: 'm1', cat: 'Щебень', name: 'Щебень', fr: '10–20 мм', price: 8730, unit: 'м³', min: 5, order: 1 },
  { id: 'm2', cat: 'Щебень', name: 'Щебень', fr: '20–40 мм', price: 7316, unit: 'м³', min: 5, order: 2 },
  { id: 'm3', cat: 'Щебень', name: 'Щебень', fr: '40–70 мм', price: 9006, unit: 'м³', min: 5, order: 3 },
  { id: 'm4', cat: 'ПГС и смеси', name: 'Балласт гравийный', fr: '—', price: 4750, unit: 'м³', min: 5, order: 4 },
  { id: 'm5', cat: 'Песок', name: 'Барханный песок', fr: '—', price: 6670, unit: 'м³', min: 5, order: 5 },
  { id: 'm6', cat: 'Грунт', name: 'Чернозём', fr: '—', price: 8730, unit: 'м³', min: 5, order: 6 },
  { id: 'm7', cat: 'ПГС и смеси', name: 'ПГС', fr: '—', price: 5720, unit: 'м³', min: 5, order: 7 },
  { id: 'm8', cat: 'ПГС и смеси', name: 'ГЩС', fr: '—', price: 6830, unit: 'м³', min: 5, order: 8 },
  { id: 'm9', cat: 'Песок', name: 'Песок', fr: '—', price: 6670, unit: 'м³', min: 5, order: 9 },
  { id: 'm10', cat: 'Отсев', name: 'Отсев', fr: '—', price: 6500, unit: 'м³', min: 5, order: 10 },
  { id: 'm11', cat: 'Грунт', name: 'Грунт', fr: '—', price: 4200, unit: 'м³', min: 5, order: 11 },
];

/**
 * 8 unique real site & equipment photos supplied by the client.
 * Excludes Telegram chat screenshots and the duplicate IMG_4484__1__1ad367ee.PNG.
 */
export const DEFAULT_OBJECTS: ObjectPhoto[] = [
  {
    id: 'o0',
    src: '/assets/aistudio/IMG_4485_3c243a7b.PNG',
    caption: 'Экскаватор SDLG на разработке котлована',
    captionKz: 'Котлован қазудағы SDLG экскаваторы',
    order: 0,
  },
  {
    id: 'o1',
    src: '/assets/aistudio/IMG_4486_43be0e18.PNG',
    caption: 'Погрузчик SD300N грузит самосвал SHACMAN',
    captionKz: 'SD300N тиегіші SHACMAN самосвалын тиеуде',
    order: 1,
  },
  {
    id: 'o2',
    src: '/assets/aistudio/IMG_4482_6cbba135.PNG',
    caption: 'Каток и экскаватор HYUNDAI на площадке',
    captionKz: 'Алаңдағы каток пен HYUNDAI экскаваторы',
    order: 2,
  },
  {
    id: 'o3',
    src: '/assets/aistudio/IMG_4481_c8b63bf1.PNG',
    caption: 'Бетономешалка SHACMAN на заливке объекта',
    captionKz: 'Нысандағы SHACMAN бетон араластырғыш',
    order: 3,
  },
  {
    id: 'o4',
    src: '/assets/aistudio/IMG_4483_3316a412.PNG',
    caption: 'Ночная укатка асфальта катком Hammtronic',
    captionKz: 'Hammtronic катогымен түнгі асфальт төсеу',
    order: 4,
  },
  {
    id: 'o5',
    src: '/assets/aistudio/Screenshot_2026-12-24_at_13.23.43_717d8104.png',
    caption: 'Укладка асфальта двумя асфальтоукладчиками',
    captionKz: 'Екі асфальт төсегішпен асфальт төсеу',
    order: 5,
  },
  {
    id: 'o6',
    src: '/assets/aistudio/Screenshot_2026-12-24_at_13.15.10_8ee6a014.png',
    caption: 'Отсыпка основания самосвалом на геосетку',
    captionKz: 'Геоторға самосвалмен негіз төгу',
    order: 6,
  },
  {
    id: 'o7',
    src: '/assets/aistudio/IMG_4484_1ad367ee.PNG',
    caption: 'Благоустроенный двор жилого комплекса',
    captionKz: 'Тұрғын үй кешенінің абаттандырылған ауласы',
    order: 7,
  },
];

export function detectDelimiter(headerLine: string): string {
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semis++;
    }
  }
  return semis > commas ? ';' : ',';
}

export function parseCsv(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];
  const firstBreak = text.search(/\r?\n/);
  const firstLine = firstBreak === -1 ? text : text.slice(0, firstBreak);
  const delimiter = detectDelimiter(firstLine);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (next === '\n') i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((v) => v.length > 0));
}

export function parsePrice(raw: string): number {
  const cleaned = String(raw || '').replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;
  // Treat comma as decimal only when followed by 1-2 digits at the end.
  const normalized = /^\d{1,3}(,\d{3})+$/.test(cleaned)
    ? cleaned.replace(/,/g, '')
    : cleaned.replace(/,/g, '.');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

export function parseMinOrder(raw: string): number {
  const match = String(raw || '').replace(/\s+/g, ' ').match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return 0;
  const num = Number.parseFloat(match[1].replace(',', '.'));
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function inferCategory(name: string, explicitCat?: string): CatalogCategory {
  const source = `${explicitCat || ''} ${name || ''}`.toLowerCase();
  if (source.includes('отсев')) return 'Отсев';
  if (source.includes('щебен') || source.includes('щебён')) return 'Щебень';
  if (source.includes('песок') || source.includes('бархан')) return 'Песок';
  if (
    source.includes('пгс') ||
    source.includes('гщс') ||
    source.includes('пщс') ||
    source.includes('балласт') ||
    source.includes('смес')
  ) {
    return 'ПГС и смеси';
  }
  if (source.includes('грунт') || source.includes('черноз')) return 'Грунт';
  return 'ПГС и смеси';
}

export function extractFraction(name: string, explicitFr?: string): { name: string; fr: string } {
  const cleanName = String(name || '').trim();
  const cleanFr = String(explicitFr || '').trim();
  if (cleanFr && cleanFr !== '—' && cleanFr !== '-') {
    return { name: cleanName, fr: cleanFr.replace(/(\d)\s*-\s*(\d)/g, '$1–$2') };
  }
  const match = cleanName.match(/(\d+\s*[–-]\s*\d+\s*мм)/i);
  if (!match) {
    return { name: cleanName, fr: '—' };
  }
  const normalizedFr = match[1].replace(/\s*[–-]\s*/g, '–').replace(/\s*мм/i, ' мм');
  const strippedName = cleanName.replace(match[0], '').replace(/\s{2,}/g, ' ').trim();
  return { name: strippedName || cleanName, fr: normalizedFr };
}

function normalizeHeader(h: string): string {
  return String(h || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCatalogCsv(csv: string): CatalogItem[] {
  const rows = parseCsv(csv);
  if (rows.length < 2) return [];

  const header = rows[0].map(normalizeHeader);
  const idx = (predicates: string[]): number =>
    header.findIndex((h) => predicates.some((p) => h === p || h.includes(p)));

  const iCat = idx(['категория', 'тип', 'группа']);
  const iName = idx(['название', 'материал', 'наименование', 'товар']);
  const iFr = idx(['фракция', 'размер']);
  const iPrice = idx(['цена от', 'цена', 'стоимость']);
  const iUnit = idx(['единица', 'ед.', 'ед']);
  const iMin = idx(['мин. заказ', 'мин заказ', 'минимум', 'мин.']);

  if (iName === -1 || iPrice === -1) {
    return [];
  }

  const items: CatalogItem[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const rawName = (row[iName] || '').trim();
    if (!rawName) continue;
    const rawPriceCell = (row[iPrice] || '').trim();
    const rawPriceLower = rawPriceCell.toLowerCase();
    const isOnRequest =
      rawPriceLower.includes('запрос') ||
      rawPriceLower.includes('сұраныс') ||
      rawPriceLower.includes('договор') ||
      rawPriceLower.includes('келісім');
    const price = parsePrice(rawPriceCell);
    if (price <= 0 && !isOnRequest) continue;

    const rawCat = iCat >= 0 ? row[iCat] : '';
    const rawFr = iFr >= 0 ? row[iFr] : '';
    const { name, fr } = extractFraction(rawName, rawFr);
    const cat = inferCategory(rawName, rawCat);
    const unit = (iUnit >= 0 && row[iUnit] ? row[iUnit].trim() : 'м³') || 'м³';
    const min = iMin >= 0 ? parseMinOrder(row[iMin] || '') : 5;

    items.push({
      id: `gs-${r}`,
      cat,
      name,
      fr,
      price,
      unit,
      min: min > 0 ? min : 1,
      order: items.length,
    });
  }

  return items;
}

export function formatLeadsCsv(leads: LeadRecord[]): string {
  const cols = ['Дата', 'Имя', 'Телефон', 'Услуга', 'Детали', 'Источник', 'Статус'];
  const escCsv = (v: unknown): string => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.map(escCsv).join(';')];
  for (const r of leads) {
    lines.push(
      [r.date, r.name, r.phone, r.service, r.details, r.source, r.status]
        .map(escCsv)
        .join(';')
    );
  }
  return `\uFEFF${lines.join('\n')}`;
}

export function digitsOnly(s: string): string {
  return String(s || '').replace(/\D/g, '');
}

export function sanitizePhoneTel(s: string): string {
  const digits = digitsOnly(s);
  return digits ? `+${digits}` : '';
}

export function buildWhatsAppUrl(text: string, phone: string): string {
  const cleanPhone = digitsOnly(phone);
  return `https://wa.me/${cleanPhone}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function safeImageSrc(src: string): string {
  return /^(data:image\/|https?:\/\/|\/assets\/|\/_blob\/)/.test(src || '') ? src : '';
}

export function safeHttpUrl(url: string): string {
  return /^https?:\/\/[^\s"'<>]+$/i.test(String(url || '').trim()) ? String(url).trim() : '';
}

export function isAppsScriptUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  return /^https:\/\/script\.google(usercontent)?\.com\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)(\?.*)?$/.test(
    trimmed
  );
}

export function sanitizeTextField(value: string, maxLen: number): string {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export interface SiteContent {
  deliveryZone: string;
  deliveryPrice: string;
  deliveryTerms: string;
  paymentMethods: string;
  kotPrice: string;
  fleetModels: string;
  vyvozPrice: string;
  truckCapacity: string;
  wasteDestination: string;
  wasteExcluded: string;
  mapEmbed: string;
  mapCaption: string;
  hidePrices: string;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  deliveryZone: 'Алматы',
  deliveryPrice: 'Из данных компании',
  deliveryTerms: 'Подача от 2 часов',
  paymentMethods: 'Безнал, НДС',
  kotPrice: 'от 700 ₸',
  fleetModels: 'Модели и характеристики добавим позже.',
  vyvozPrice: 'от 15 000 ₸',
  truckCapacity: 'Вместимость кузовов самосвалов: указать из данных компании.',
  wasteDestination: 'Указать, куда вывозим и есть ли подтверждающие документы.',
  wasteExcluded: 'Список ограничений добавим от компании.',
  mapEmbed:
    'https://maps.google.com/maps?q=43.283967,76.981586&z=16&hl=ru&output=embed',
  mapCaption: 'г. Алматы, БЦ «Станица», улица Чаплина 66/71, офис 223.1',
  hidePrices: '',
};

export interface ParsedMapEmbed {
  mode: 'empty' | 'iframe' | 'link';
  url: string;
}

const IFRAME_MAP_HOSTS = [
  'www.google.com/maps/embed',
  'google.com/maps/embed',
  'maps.google.com/maps',
  'yandex.ru/map-widget',
  'yandex.kz/map-widget',
  'widgets.2gis.com',
  'openstreetmap.org/export/embed',
  'www.openstreetmap.org/export/embed',
];

/**
 * Safely parses whatever the admin pastes into the "Map" field:
 * - full <iframe src="https://..."></iframe> snippet from Google/Yandex/2GIS
 * - direct embed URL
 * - regular map link (2GIS / Google Maps / Yandex Maps)
 */
export function parseMapEmbedInput(raw: string): ParsedMapEmbed {
  const input = String(raw || '').trim();
  if (!input) return { mode: 'empty', url: '' };

  let candidate = input;
  const iframeSrcMatch = input.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  if (iframeSrcMatch) {
    candidate = iframeSrcMatch[1].trim();
  }

  // Decode basic HTML entities that embed snippets occasionally include.
  candidate = candidate.replace(/&amp;/g, '&');

  const safeUrl = safeHttpUrl(candidate);
  if (!safeUrl || !safeUrl.startsWith('https://')) {
    return { mode: 'empty', url: '' };
  }

  const lower = safeUrl.toLowerCase();
  const isEmbed =
    Boolean(iframeSrcMatch) ||
    IFRAME_MAP_HOSTS.some((host) => lower.includes(host)) ||
    lower.includes('output=embed') ||
    lower.includes('/map-widget/');

  return { mode: isEmbed ? 'iframe' : 'link', url: safeUrl };
}

export interface SiteSettingsPatch {
  phone1?: string;
  phone2?: string;
  wa1?: string;
  wa2?: string;
  address?: string;
  hours?: string;
  requisites?: string;
  instagram?: string;
  deliveryZone?: string;
  deliveryPrice?: string;
  deliveryTerms?: string;
  paymentMethods?: string;
  kotPrice?: string;
  fleetModels?: string;
  vyvozPrice?: string;
  truckCapacity?: string;
  wasteDestination?: string;
  wasteExcluded?: string;
  mapEmbed?: string;
  mapCaption?: string;
  hidePrices?: string;
}

const SETTINGS_KEY_MAP: Array<[keyof SiteSettingsPatch, string[]]> = [
  ['phone1', ['phone1', 'телефон 1', 'телефон1']],
  ['phone2', ['phone2', 'телефон 2', 'телефон2']],
  ['wa1', ['wa1', 'whatsapp 1', 'whatsapp1']],
  ['wa2', ['wa2', 'whatsapp 2', 'whatsapp2']],
  ['address', ['address', 'адрес', 'адрес офиса', 'адрес базы']],
  ['hours', ['hours', 'график', 'график работы', 'режим работы']],
  ['requisites', ['requisites', 'реквизиты', 'реквизиты и документы', 'бин']],
  ['instagram', ['instagram', 'инстаграм']],
  ['deliveryZone', ['deliveryzone', 'зона доставки']],
  ['deliveryPrice', ['deliveryprice', 'стоимость доставки', 'доставка цена']],
  ['deliveryTerms', ['deliveryterms', 'сроки доставки', 'срок доставки']],
  ['paymentMethods', ['paymentmethods', 'способы оплаты', 'оплата']],
  ['kotPrice', ['kotprice', 'цена котлован', 'котлован цена']],
  ['fleetModels', ['fleetmodels', 'модели техники', 'характеристики техники', 'техника']],
  ['vyvozPrice', ['vyvozprice', 'цена вывоз', 'вывоз цена']],
  ['truckCapacity', ['truckcapacity', 'вместимость кузова', 'вместимость кузовов', 'объем кузова']],
  ['wasteDestination', ['wastedestination', 'куда вывозим', 'полигон']],
  ['wasteExcluded', ['wasteexcluded', 'что не вывозим', 'ограничения']],
  ['mapEmbed', ['mapembed', 'карта', 'ссылка на карту', 'код карты']],
  ['mapCaption', ['mapcaption', 'подпись карты']],
  ['hidePrices', ['hideprices', 'скрыть цены', 'отключить цены', 'цены']],
];

/**
 * Parses an optional "Настройки" tab in Google Sheet #1 (columns: Ключ | Значение).
 */
export function parseSiteSettingsCsv(csv: string): SiteSettingsPatch {
  const rows = parseCsv(csv);
  if (rows.length < 2) return {};

  const patch: SiteSettingsPatch = {};
  for (let i = 0; i < rows.length; i++) {
    const rawKey = normalizeHeader(rows[i][0] || '');
    const rawVal = String(rows[i][1] || '').trim();
    if (!rawKey || !rawVal) continue;
    if (i === 0 && (rawKey === 'ключ' || rawKey === 'поле' || rawKey === 'key')) continue;

    for (const [field, aliases] of SETTINGS_KEY_MAP) {
      if (aliases.includes(rawKey)) {
        if (field === 'hidePrices') {
          const norm = rawVal.toLowerCase();
          patch.hidePrices =
            norm === '1' ||
            norm === 'true' ||
            norm === 'да' ||
            norm === 'yes' ||
            norm === 'скрыть' ||
            norm === 'выкл' ||
            norm === 'off'
              ? '1'
              : '';
        } else {
          patch[field] = rawVal.slice(0, field === 'mapEmbed' ? 1200 : 600);
        }
        break;
      }
    }
  }
  return patch;
}

export const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(5000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    var contents = '{}';
    if (e && e.postData && e.postData.contents) {
      contents = e.postData.contents;
    }
    var data = JSON.parse(contents);
    if (data.test) {
      var testRes = JSON.stringify({ ok: true, test: true });
      return ContentService.createTextOutput(testRes).setMimeType(ContentService.MimeType.JSON);
    }
    var lastRow = sheet.getLastRow();
    var targetRow = Math.max(2, lastRow + 1);
    if (lastRow >= 2) {
      var cols = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
      for (var i = 0; i < cols.length; i++) {
        var a = String(cols[i][0]).trim();
        var b = String(cols[i][1]).trim();
        var c = String(cols[i][2]).trim();
        if (!a && !b && !c) {
          targetRow = i + 2;
          break;
        }
      }
    }
    var dt = data.date;
    if (!dt) {
      dt = new Date().toLocaleString('ru-RU');
    }
    var row = [
      dt,
      data.name || '',
      data.phone || '',
      data.service || '',
      data.details || '',
      data.source || 'Сайт',
      data.status || 'Новая'
    ];
    sheet.getRange(targetRow, 1, 1, 7).setValues([row]);
    var okRes = JSON.stringify({ ok: true, row: targetRow });
    return ContentService.createTextOutput(okRes).setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (hasLock) {
      lock.releaseLock();
    }
  }
}

function doGet() {
  var readyRes = JSON.stringify({ ok: true, status: 'ready' });
  return ContentService.createTextOutput(readyRes).setMimeType(ContentService.MimeType.JSON);
}`;

