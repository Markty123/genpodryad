import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_CATALOG,
  DEFAULT_OBJECTS,
  buildWhatsAppUrl,
  extractFraction,
  formatLeadsCsv,
  inferCategory,
  isAppsScriptUrl,
  parseCatalogCsv,
  parseCsv,
  parseMapEmbedInput,
  parseMinOrder,
  parsePrice,
  parseSiteSettingsCsv,
  safeImageSrc,
  sanitizePhoneTel,
} from './sheets.ts';

test('parseCsv handles BOM, CRLF, quoted commas, and escaped quotes', () => {
  const raw = '\uFEFF"Название","Цена от","Примечание"\r\n"Щебень, гранитный","от 8 730 ₸","""ГОСТ"" 8267"\r\n';
  const rows = parseCsv(raw);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], ['Название', 'Цена от', 'Примечание']);
  assert.deepEqual(rows[1], ['Щебень, гранитный', 'от 8 730 ₸', '"ГОСТ" 8267']);
});

test('parseCsv auto-detects semicolon delimiter', () => {
  const rows = parseCsv('Название;Цена от\nПесок;от 6 670 ₸');
  assert.deepEqual(rows, [
    ['Название', 'Цена от'],
    ['Песок', 'от 6 670 ₸'],
  ]);
});

test('parsePrice and parseMinOrder normalize Russian/Kazakh sheet formats', () => {
  assert.equal(parsePrice('от 8 730 ₸'), 8730);
  assert.equal(parsePrice('7 316 ₸ '), 7316);
  assert.equal(parsePrice('12,500'), 12500);
  assert.equal(parsePrice(''), 0);
  assert.equal(parseMinOrder('5 м³'), 5);
  assert.equal(parseMinOrder('10,5 м³'), 10.5);
  assert.equal(parseMinOrder(''), 0);
});

test('extractFraction and inferCategory classify all Sheet #1 items accurately', () => {
  assert.deepEqual(extractFraction('Щебень 5–10 мм'), { name: 'Щебень', fr: '5–10 мм' });
  assert.deepEqual(extractFraction('Щебень 40-70 мм'), { name: 'Щебень', fr: '40–70 мм' });
  assert.deepEqual(extractFraction('Балласт гравийный'), { name: 'Балласт гравийный', fr: '—' });
  assert.equal(inferCategory('Щебень 5–10 мм'), 'Щебень');
  assert.equal(inferCategory('Барханный песок'), 'Песок');
  assert.equal(inferCategory('Балласт гравийный'), 'ПГС и смеси');
  assert.equal(inferCategory('ГЩС'), 'ПГС и смеси');
  assert.equal(inferCategory('Отсев'), 'Отсев');
  assert.equal(inferCategory('Чернозем'), 'Грунт');
});

test('parseCatalogCsv parses exact live Google Sheet #1 CSV rows', () => {
  const csv = [
    'Название,Цена от,Единица,Мин. заказ',
    'Щебень 5–10 мм,от 8 730 ₸,м³,5 м³',
    'Щебень 10–20 мм,от 8 730 ₸,м³,5 м³',
    'Щебень 20–40 мм,от 7 316 ₸ ,м³,5 м³',
    'Щебень 40-70 мм,от 9 006 ₸,м³,5 м³',
    'Балласт гравийный,от 4 750 ₸,м³,5 м³',
    'Барханный песок,от 6 670 ₸,м³,5 м³',
    'Чернозем,от 8 730 ₸,м³,5 м³',
    'ПГС,от 5 720 ₸,м³,5 м³',
    'ГЩС,от 6 830 ₸,м³,5 м³',
    'Песок,от 6 670 ₸,м³,5 м³',
    'Отсев,от 6 500 ₸,м³,5 м³',
    'Грунт,от 4 200 ₸,м³,5 м³',
  ].join('\n');

  const items = parseCatalogCsv(csv);
  assert.equal(items.length, 12);
  assert.equal(items[0].name, 'Щебень');
  assert.equal(items[0].fr, '5–10 мм');
  assert.equal(items[0].price, 8730);
  assert.equal(items[3].fr, '40–70 мм');
  assert.equal(items[3].price, 9006);
  assert.equal(items[4].cat, 'ПГС и смеси');
  assert.equal(items[4].price, 4750);
  assert.equal(items[5].cat, 'Песок');
  assert.equal(items[6].cat, 'Грунт');
  assert.equal(items[11].name, 'Грунт');
  assert.equal(items[11].price, 4200);
});

test('parseCatalogCsv returns empty array when headers are invalid or empty', () => {
  assert.deepEqual(parseCatalogCsv(''), []);
  assert.deepEqual(parseCatalogCsv('Название,Фракция,Цена от,Единица,Мин. заказ\n'), []);
  assert.deepEqual(parseCatalogCsv('Foo,Bar\n1,2\n'), []);
});

test('formatLeadsCsv matches Sheet #2 columns and escapes quotes', () => {
  const csv = formatLeadsCsv([
    {
      id: 'l1',
      date: '24.12.2026, 13:45',
      name: 'Тимур',
      phone: '+7 (775) 111-22-33',
      service: 'Щебень 5–10 мм',
      details: 'Нужно "20" м³',
      source: 'Главная',
      status: 'Новая',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF"Дата";"Имя";"Телефон";"Услуга";"Детали";"Источник";"Статус"'));
  assert.ok(csv.includes('"Нужно ""20"" м³"'));
});

test('DEFAULT_CATALOG matches 12 real items and DEFAULT_OBJECTS has 8 unique real files', () => {
  assert.equal(DEFAULT_CATALOG.length, 12);
  assert.equal(DEFAULT_OBJECTS.length, 8);

  const uniqueSrcs = new Set(DEFAULT_OBJECTS.map((o) => o.src));
  assert.equal(uniqueSrcs.size, 8);

  for (const obj of DEFAULT_OBJECTS) {
    assert.ok(obj.src.startsWith('/assets/aistudio/'), `Expected /assets/aistudio/ prefix: ${obj.src}`);
    assert.ok(!obj.src.includes('telegram.messenger'), `Telegram screenshot leaked into gallery: ${obj.src}`);
    assert.ok(!obj.src.includes('IMG_4484__1__'), `Duplicate IMG_4484 leaked into gallery: ${obj.src}`);
    const fullPath = path.resolve('public', obj.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `Missing image asset on disk: ${fullPath}`);
  }
});

test('phone, WhatsApp, image src, and Apps Script URL sanitizers behave safely', () => {
  assert.equal(sanitizePhoneTel('+7 (775) 806-28-93'), '+77758062893');
  assert.equal(
    buildWhatsAppUrl('Привет!', '+7 (775) 806-28-93'),
    'https://wa.me/77758062893?text=%D0%9F%D1%80%D0%B8%D0%B2%D0%B5%D1%82!'
  );
  assert.equal(safeImageSrc('/assets/aistudio/IMG_4485_3c243a7b.PNG'), '/assets/aistudio/IMG_4485_3c243a7b.PNG');
  assert.equal(safeImageSrc('javascript:alert(1)'), '');
  assert.equal(
    isAppsScriptUrl('https://script.google.com/macros/s/AKfycbx123_abc-def/exec'),
    true
  );
  assert.equal(isAppsScriptUrl('https://evil.example.com/hook'), false);
});

test('parseMapEmbedInput safely parses iframe snippets, embed URLs, regular links, and rejects unsafe URLs', () => {
  assert.deepEqual(parseMapEmbedInput(''), { mode: 'empty', url: '' });
  assert.deepEqual(parseMapEmbedInput('javascript:alert(1)'), { mode: 'empty', url: '' });
  assert.deepEqual(parseMapEmbedInput('http://insecure.example.com/map'), { mode: 'empty', url: '' });

  const iframe =
    '<iframe src="https://yandex.kz/map-widget/v1/?um=constructor%3Aabc&amp;source=constructor" width="100%"></iframe>';
  assert.deepEqual(parseMapEmbedInput(iframe), {
    mode: 'iframe',
    url: 'https://yandex.kz/map-widget/v1/?um=constructor%3Aabc&source=constructor',
  });

  assert.deepEqual(
    parseMapEmbedInput('https://www.google.com/maps/embed?pb=!1m18!1m12'),
    { mode: 'iframe', url: 'https://www.google.com/maps/embed?pb=!1m18!1m12' }
  );

  assert.deepEqual(parseMapEmbedInput('https://2gis.kz/almaty/geo/12345'), {
    mode: 'link',
    url: 'https://2gis.kz/almaty/geo/12345',
  });
});

test('parseSiteSettingsCsv parses Russian and English keys from Sheet #1 settings tab', () => {
  const csv = [
    'Ключ,Значение',
    'Адрес,"г. Алматы, ул. Рыскулова 10"',
    'Стоимость доставки,от 15 000 ₸ по городу',
    'Вместимость кузова,"20–25 м³"',
    'Куда вывозим,Лицензированный полигон с актами',
    'Что не вывозим,Бытовой и токсичный мусор',
    'Модели техники,"SHACMAN, SDLG, HYUNDAI"',
    'mapEmbed,https://2gis.kz/almaty/firm/123',
    'Неизвестный ключ,Игнорируется',
  ].join('\n');

  assert.deepEqual(parseSiteSettingsCsv(csv), {
    address: 'г. Алматы, ул. Рыскулова 10',
    deliveryPrice: 'от 15 000 ₸ по городу',
    truckCapacity: '20–25 м³',
    wasteDestination: 'Лицензированный полигон с актами',
    wasteExcluded: 'Бытовой и токсичный мусор',
    fleetModels: 'SHACMAN, SDLG, HYUNDAI',
    mapEmbed: 'https://2gis.kz/almaty/firm/123',
  });
});
