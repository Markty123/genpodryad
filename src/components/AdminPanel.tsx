import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { verifyAdminPassword } from '../lib/adminAuth';
import { testWebhookWithFallback, withBase } from '../lib/sheetClient';
import {
  APPS_SCRIPT_SNIPPET,
  CATALOG_CATEGORIES,
  LEAD_STATUSES,
  formatLeadsCsv,
  parseMapEmbedInput,
  safeHttpUrl,
  safeImageSrc,
  sanitizePhoneTel,
  type CatalogCategory,
  type CatalogItem,
  type LeadRecord,
  type LeadStatus,
  type ObjectPhoto,
  type SiteContent,
} from '../utils/sheets';

export interface SiteContacts {
  phone1: string;
  phone2: string;
  wa1: string;
  wa2: string;
  editSheetUrl: string;
  leadsSheetUrl: string;
  sheetUrl: string;
  address: string;
  hours: string;
  requisites: string;
  instagram: string;
}

interface AdminPanelProps {
  catalog: CatalogItem[];
  objects: ObjectPhoto[];
  contacts: SiteContacts;
  siteContent: SiteContent;
  leads: LeadRecord[];
  syncStatus: {
    source: 'google-sheets' | 'fallback' | 'local';
    updatedAt: string;
    error?: string;
    syncing: boolean;
  };
  settingsFoundInSheet: boolean;
  onCatalogChange: (next: CatalogItem[]) => void;
  onSyncFromSheet: () => Promise<void>;
  onResetCatalog: () => void;
  onObjectsChange: (next: ObjectPhoto[]) => void;
  onResetObjects: () => void;
  onContactsSave: (next: SiteContacts) => void;
  onSiteContentSave: (next: SiteContent) => void;
  onSiteContentReset: () => void;
  onLeadsChange: (next: LeadRecord[]) => void;
  onToast: (msg: string) => void;
  webhookConfiguredOnServer: boolean;
}

type AdminTab = 'cat' | 'cnt' | 'obj' | 'con' | 'req';

const SHEET1_SETTINGS_KEYS = [
  ['Адрес', 'Офис / база компании'],
  ['График', 'Напр. 24/7'],
  ['Реквизиты', 'ТОО, БИН, банк, ЭДО'],
  ['Телефон 1', '+7 (...) ...'],
  ['Телефон 2', '+7 (...) ...'],
  ['WhatsApp 1', '7775...'],
  ['WhatsApp 2', '7775...'],
  ['Instagram', 'https://instagram.com/...'],
  ['Зона доставки', 'Алматы и область'],
  ['Стоимость доставки', 'Расчёт / фикс. цена'],
  ['Сроки доставки', 'Подача от 2 часов'],
  ['Способы оплаты', 'Безнал, НДС, наличные'],
  ['Цена котлован', 'от 700 ₸'],
  ['Модели техники', 'Экскаваторы, погрузчики…'],
  ['Цена вывоз', 'от 15 000 ₸'],
  ['Вместимость кузова', 'Напр. 20–25 т / 18 м³'],
  ['Куда вывозим', 'Полигон, документы'],
  ['Что не вывозим', 'Бытовой, токсичный и т.д.'],
  ['Карта', 'Код <iframe> или ссылка'],
  ['Подпись карты', 'Напр. Алматы, база'],
  ['Скрыть цены', '«да» — скрыть цены, «нет» — показать'],
] as const;

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Ошибка чтения файла'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Неподдерживаемый формат фото'));
      img.onload = () => {
        const max = 960;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AdminPanel({
  catalog,
  objects,
  contacts,
  siteContent,
  leads,
  syncStatus,
  settingsFoundInSheet,
  onCatalogChange,
  onSyncFromSheet,
  onResetCatalog,
  onObjectsChange,
  onResetObjects,
  onContactsSave,
  onSiteContentSave,
  onSiteContentReset,
  onLeadsChange,
  onToast,
  webhookConfiguredOnServer,
}: AdminPanelProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<AdminTab>('cat');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [authError, setAuthError] = useState('');
  const [fails, setFails] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [armedId, setArmedId] = useState<string | null>(null);
  const [imgUrl, setImgUrl] = useState('');
  const [imgCap, setImgCap] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [draftContacts, setDraftContacts] = useState<SiteContacts>(contacts);
  const [draftContent, setDraftContent] = useState<SiteContent>(siteContent);
  const [webhookTest, setWebhookTest] = useState<{
    loading: boolean;
    ok?: boolean;
    msg?: string;
  }>({ loading: false });
  const [scriptCopied, setScriptCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const armTimerRef = useRef<number | null>(null);
  const pwInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftContacts(contacts);
  }, [contacts]);

  useEffect(() => {
    setDraftContent(siteContent);
  }, [siteContent]);

  useEffect(() => {
    if (!unlocked) {
      const id = window.setTimeout(() => pwInputRef.current?.focus(), 480);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [unlocked]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
    };
  }, []);

  function armAction(key: string, action: () => void) {
    if (armedId === key) {
      setArmedId(null);
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
      action();
      return;
    }
    setArmedId(key);
    if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
    armTimerRef.current = window.setTimeout(() => setArmedId(null), 3000);
  }

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (Date.now() < lockUntil) {
      setAuthError('Слишком много попыток. Подождите минуту.');
      return;
    }
    const ok = await verifyAdminPassword(password.trim());
    setPassword('');
    if (ok) {
      setUnlocked(true);
      setFails(0);
      setAuthError('');
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setUnlocked(false), 20 * 60_000);
      onToast('Вход выполнен');
    } else {
      const nextFails = fails + 1;
      if (nextFails >= 5) {
        setLockUntil(Date.now() + 60_000);
        setFails(0);
      } else {
        setFails(nextFails);
      }
      setAuthError('Неверный пароль');
    }
  }

  function handleLogout() {
    setUnlocked(false);
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }

  function updateCatalogItem(id: string, patch: Partial<CatalogItem>) {
    onCatalogChange(catalog.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    onToast('Сохранено');
  }

  function handleAddCatalogItem() {
    onCatalogChange([
      ...catalog,
      {
        id: `m${Date.now()}`,
        cat: 'Щебень',
        name: 'Новая позиция',
        fr: '—',
        price: 0,
        unit: 'м³',
        min: 5,
        order: Date.now(),
      },
    ]);
    onToast('Позиция добавлена');
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const next = [...objects];
    let done = 0;
    for (const file of files) {
      done += 1;
      setUploadStatus(`Загрузка ${done} из ${files.length}…`);
      try {
        const dataUrl = await compressImage(file);
        const cap = file.name.replace(/\.[^.]+$/, '');
        next.push({
          id: `o${Date.now()}${done}`,
          src: dataUrl,
          caption: cap,
          captionKz: cap,
          order: Date.now() + done,
        });
      } catch {
        onToast('Не удалось обработать фото');
      }
    }
    setUploadStatus('');
    e.target.value = '';
    onObjectsChange(next);
    onToast('Фото добавлены');
  }

  function handleAddPhotoUrl() {
    const valid = safeHttpUrl(imgUrl);
    if (!valid) {
      onToast('Введите ссылку https://');
      return;
    }
    const cap = imgCap.trim() || 'Новый объект';
    onObjectsChange([
      ...objects,
      {
        id: `o${Date.now()}`,
        src: valid,
        caption: cap,
        captionKz: cap,
        order: Date.now(),
      },
    ]);
    setImgUrl('');
    setImgCap('');
    onToast('Фото добавлено');
  }

  function handleDownloadCsv() {
    const csv = formatLeadsCsv(leads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'genpodryad-leads.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    onToast('CSV скачан');
  }

  function handleDownloadGuide() {
    const keysList = SHEET1_SETTINGS_KEYS.map(([k, hint]) => `| \`${k}\` | ${hint} |`).join('\n');
    const md = [
      '# Инструкция по настройке сайта Genpodryad и Google Таблиц',
      '',
      '> **Режим инкогнито:** правки, сделанные только в админке, хранятся в текущем браузере и сбрасываются при закрытии окна инкогнито. Чтобы изменения и заявки работали постоянно и для всех посетителей, используйте Google Таблицы №1 и №2 и переменную окружения `LEADS_WEBHOOK_URL`.',
      '',
      '## Ссылки',
      `- **Таблица №1 (цены и редактирование сайта):** ${draftContacts.editSheetUrl}`,
      `- **Таблица №2 (автозапись заявок):** ${draftContacts.leadsSheetUrl}`,
      '',
      '## 1. Таблица №1 — цены, контакты, тексты и карта',
      '1. Лист **«Все»** уже подключён и автоматически обновляет каталог и цены для всех посетителей.',
      '2. Чтобы менять остальные данные сайта из таблицы, создайте вкладку **`Настройки`** (столбец A — `Ключ`, столбец B — `Значение`).',
      '3. Доступ к таблице: **Поделиться → Доступ по ссылке → Читатель**.',
      '',
      '| Ключ | Значение / пример |',
      '| --- | --- |',
      keysList,
      '',
      '## 2. Таблица №2 — автозапись заявок (Google Apps Script)',
      '1. Откройте **Таблицу №2** → меню **Расширения → Apps Script**.',
      '2. Удалите старый код, вставьте код ниже и сохраните (`Ctrl+S`).',
      '3. Нажмите **Начать развёртывание → Новое развёртывание → Веб-приложение**.',
      '4. Укажите: Запуск от имени **«Я»**, У кого есть доступ **«Все» (Anyone)** → Развернуть.',
      '5. Скопируйте URL вида `https://script.google.com/macros/s/.../exec`.',
      '6. Вставьте URL в админке («Контакты и график») и нажмите **«Проверить связь с Таблицей №2»**.',
      '7. Чтобы заявки приходили от **всех** посетителей, добавьте эту ссылку в переменную окружения `LEADS_WEBHOOK_URL` на сервере.',
      '',
      '```javascript',
      APPS_SCRIPT_SNIPPET,
      '```',
      '',
      '## 3. Как добавить карту (Google / Яндекс / 2ГИС)',
      '1. В карте найдите нужный адрес → нажмите **«Поделиться / Встроить карту»**.',
      '2. Скопируйте HTML-код `<iframe>...</iframe>` (для интерактивной карты на сайте) или обычную ссылку `https://...` (карточка с кнопкой «Открыть на карте»).',
      '3. Вставьте в **Таблицу №1 → `Настройки` → ключ `Карта`** или в **Админку → «Контент и карта»**.',
      '',
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'genpodryad-instruction.md';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    onToast('Инструкция скачана');
  }

  async function handleCopyScript() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = APPS_SCRIPT_SNIPPET;
      ta.className = 'sr-only';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
    }
    if (ok) {
      setScriptCopied(true);
      onToast('Код Apps Script скопирован');
      window.setTimeout(() => setScriptCopied(false), 2000);
    } else {
      onToast('Выделите код и скопируйте вручную');
    }
  }

  async function handleTestWebhook() {
    setWebhookTest({ loading: true });
    const result = await testWebhookWithFallback(draftContacts.sheetUrl);
    setWebhookTest({
      loading: false,
      ok: result.ok,
      msg: result.msg,
    });
    if (result.ok) {
      onToast('Проверка отправлена');
    }
  }

  if (!unlocked) {
    return (
      <div className="gate">
        <div className="gate-hd">
          <div className="gate-ic" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h2>Вход в админку</h2>
        </div>
        <p className="mu mb-[18px] text-[15px]">
          Введите пароль сотрудника для доступа к ценам, фото, контактам и заявкам.
        </p>
        <form className="fm" id="gt" onSubmit={handleUnlock}>
          <label className="pw-lbl" htmlFor="gp">
            Пароль
          </label>
          <div className="pw-wrap">
            <input
              ref={pwInputRef}
              type={showPw ? 'text' : 'password'}
              id="gp"
              autoComplete="current-password"
              maxLength={64}
              placeholder="Введите пароль"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="pw-eye"
              id="gp-eye"
              onClick={() => setShowPw((v) => !v)}
            >
              {showPw ? 'Скрыть' : 'Показать'}
            </button>
          </div>
          <button className="btn" type="submit">
            Войти в админку
          </button>
          {authError && (
            <p className="ok" id="ge" role="alert">
              {authError}
            </p>
          )}
        </form>
        <a href="#home" className="gate-back">
          ← Вернуться на сайт
        </a>
      </div>
    );
  }

  const newLeadsCount = leads.filter((x) => x.status === 'Новая').length;
  const syncLabel =
    syncStatus.source === 'google-sheets'
      ? `Синхронизировано с Google Таблицей (${catalog.length} поз.)`
      : syncStatus.source === 'fallback'
        ? `Используются резервные данные (${syncStatus.error || 'таблица недоступна'})`
        : `Локальные изменения (${catalog.length} поз.)`;

  return (
    <div>
      <div className="tabs">
        {(
          [
            ['cat', 'Каталог и цены'],
            ['cnt', 'Контент и карта'],
            ['obj', 'Объекты и названия'],
            ['con', 'Контакты и график'],
            ['req', newLeadsCount ? `Заявки (${newLeadsCount})` : 'Заявки'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'on' : ''}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="dl flex-none ml-auto"
          onClick={handleLogout}
        >
          Выйти
        </button>
      </div>

      {tab === 'cat' && (
        <div>
          <div className="cd mb-[14px]">
            <div className="row items-center justify-between">
              <div>
                <h3 className="mb-1">Таблица №1 — редактирование прайса</h3>
                <p className="mu m-0 text-[14px]">
                  {syncLabel}
                  {syncStatus.updatedAt
                    ? ` · ${new Date(syncStatus.updatedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                  <br />
                  {settingsFoundInSheet
                    ? 'Вкладка «Настройки» в Таблице №1 найдена — контент и контакты синхронизируются.'
                    : 'Чтобы редактировать контакты, тексты и карту прямо из Таблицы №1, добавьте вкладку «Настройки» (подробно во вкладке «Контакты и график»).'}
                </p>
              </div>
              <div className="sheet-links">
                <button
                  type="button"
                  className="btn sm"
                  disabled={syncStatus.syncing}
                  onClick={() => void onSyncFromSheet()}
                >
                  {syncStatus.syncing ? 'Синхронизация…' : 'Синхронизировать с таблицей'}
                </button>
                <a
                  className="btn g sm"
                  href={safeHttpUrl(contacts.editSheetUrl) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Открыть таблицу цен
                </a>
              </div>
            </div>
          </div>

          <div className="sheet-box mb-[14px]">
            <div className="row items-center justify-between gap-3">
              <div>
                <h3 className="mb-1">
                  Показывать цены на сайте:{' '}
                  <span>{siteContent.hidePrices === '1' ? 'ВЫКЛЮЧЕНО' : 'ВКЛЮЧЕНО'}</span>
                </h3>
                <p className="mu m-0 text-[14px]">
                  {siteContent.hidePrices === '1'
                    ? 'Вместо цифр на сайте отображается «Цена по запросу» (на главной, в прайсе, на страницах котлованов и вывоза).'
                    : 'Сейчас на сайте видны цены из каталога. Нажмите кнопку справа, чтобы скрыть все цены.'}
                  <br />
                  Переключатель сохраняется в этом браузере. Чтобы скрыть цены сразу для всех на
                  genpodryad.kz, добавьте строку <b>Скрыть цены | да</b> во вкладку «Настройки»
                  Таблицы №1.
                </p>
              </div>
              <button
                type="button"
                className={siteContent.hidePrices === '1' ? 'btn sm' : 'btn g sm'}
                onClick={() => {
                  const hide = siteContent.hidePrices !== '1';
                  onSiteContentSave({
                    ...siteContent,
                    hidePrices: hide ? '1' : '',
                  });
                  onToast(
                    hide
                      ? 'Цены скрыты — на сайте показано «Цена по запросу»'
                      : 'Цены снова включены на сайте'
                  );
                }}
              >
                {siteContent.hidePrices === '1' ? 'Включить цены' : 'Отключить цены'}
              </button>
            </div>
          </div>

          <div className="row mb-[14px]">
            <button type="button" className="btn" onClick={handleAddCatalogItem}>
              Добавить позицию
            </button>
            <button
              type="button"
              className="btn g"
              onClick={() => {
                onResetCatalog();
                onToast('Каталог сброшен к данным таблицы');
              }}
            >
              Сбросить к стандартным
            </button>
          </div>

          {catalog.map((r) => (
            <div key={r.id} className="ar" data-c="catalog" data-id={r.id}>
              <label>
                Категория
                <select
                  value={r.cat}
                  onChange={(e) =>
                    updateCatalogItem(r.id, { cat: e.target.value as CatalogCategory })
                  }
                >
                  {CATALOG_CATEGORIES.slice(1).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="f2">
                Название
                <input
                  maxLength={80}
                  value={r.name}
                  onChange={(e) => updateCatalogItem(r.id, { name: e.target.value })}
                />
              </label>
              <label>
                Фракция
                <input
                  maxLength={20}
                  value={r.fr}
                  onChange={(e) => updateCatalogItem(r.id, { fr: e.target.value })}
                />
              </label>
              <label>
                Цена от, ₸
                <input
                  type="number"
                  min={0}
                  value={r.price}
                  onChange={(e) =>
                    updateCatalogItem(r.id, { price: Number(e.target.value) || 0 })
                  }
                />
              </label>
              <label>
                Единица
                <select
                  value={r.unit}
                  onChange={(e) => updateCatalogItem(r.id, { unit: e.target.value })}
                >
                  <option value="м³">м³</option>
                  <option value="т">т</option>
                </select>
              </label>
              <label>
                Мин. заказ
                <input
                  type="number"
                  min={0}
                  value={r.min}
                  onChange={(e) =>
                    updateCatalogItem(r.id, { min: Number(e.target.value) || 0 })
                  }
                />
              </label>
              <button
                type="button"
                className={`dl${armedId === `cat-${r.id}` ? ' arm' : ''}`}
                onClick={() =>
                  armAction(`cat-${r.id}`, () => {
                    onCatalogChange(catalog.filter((x) => x.id !== r.id));
                    onToast('Удалено');
                  })
                }
              >
                {armedId === `cat-${r.id}` ? 'Точно удалить?' : 'Удалить'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'cnt' && (() => {
        const previewMap = parseMapEmbedInput(draftContent.mapEmbed);
        return (
          <div>
            <div className="ar cn">
              <div className="f2">
                <h3 className="adm-sec-title">Доставка и оплата (страница «Инертные материалы»)</h3>
                <p className="mu m-0 text-[13px]">
                  Эти поля заменяют временные заглушки в блоке «Доставка и оплата».
                </p>
              </div>
              <label>
                Зона доставки
                <input
                  maxLength={200}
                  value={draftContent.deliveryZone}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, deliveryZone: e.target.value })
                  }
                />
              </label>
              <label>
                Стоимость доставки
                <input
                  maxLength={200}
                  value={draftContent.deliveryPrice}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, deliveryPrice: e.target.value })
                  }
                />
              </label>
              <label>
                Сроки доставки
                <input
                  maxLength={200}
                  value={draftContent.deliveryTerms}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, deliveryTerms: e.target.value })
                  }
                />
              </label>
              <label>
                Способы оплаты
                <input
                  maxLength={200}
                  value={draftContent.paymentMethods}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, paymentMethods: e.target.value })
                  }
                />
              </label>

              <div className="f2 mt-2">
                <h3 className="adm-sec-title">Котлованы и техника</h3>
              </div>
              <label>
                Ориентир цены (котлованы, за м³)
                <input
                  maxLength={80}
                  placeholder="Напр. от 700 ₸"
                  value={draftContent.kotPrice}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, kotPrice: e.target.value })
                  }
                />
              </label>
              <label>
                Ориентир цены (вывоз мусора, за рейс)
                <input
                  maxLength={80}
                  placeholder="Напр. от 15 000 ₸"
                  value={draftContent.vyvozPrice}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, vyvozPrice: e.target.value })
                  }
                />
              </label>
              <label className="f2">
                Модели и характеристики техники (котлованы)
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Например: SHACMAN X3000 (25 т), SDLG LG953, HYUNDAI R220..."
                  value={draftContent.fleetModels}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, fleetModels: e.target.value })
                  }
                />
              </label>

              <div className="f2 mt-2">
                <h3 className="adm-sec-title">Вывоз строительного мусора</h3>
              </div>
              <label className="f2">
                Вместимость кузовов самосвалов
                <input
                  maxLength={300}
                  placeholder="Например: кузов 18–20 м³ / до 25 тонн"
                  value={draftContent.truckCapacity}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, truckCapacity: e.target.value })
                  }
                />
              </label>
              <label className="f2">
                Куда вывозим (полигон и документы)
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Официальный полигон, предоставляем талоны и акты утилизации"
                  value={draftContent.wasteDestination}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, wasteDestination: e.target.value })
                  }
                />
              </label>
              <label className="f2">
                Что не вывозим (ограничения)
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Бытовые отходы, химикаты, токсичные вещества и т.п."
                  value={draftContent.wasteExcluded}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, wasteExcluded: e.target.value })
                  }
                />
              </label>

              <div className="f2 mt-2">
                <h3 className="adm-sec-title">Карта (раздел «О компании и контакты»)</h3>
                <p className="mu m-0 text-[13px]">
                  Вставьте код <b>&lt;iframe ...&gt;</b> из Google Карт / Яндекс Карт / 2ГИС для
                  интерактивной карты прямо на сайте или обычную ссылку <b>https://...</b> (будет
                  карточка с кнопкой «Открыть на карте»).
                </p>
              </div>
              <label className="f2">
                Код iframe или ссылка на карту
                <textarea
                  rows={3}
                  maxLength={1200}
                  placeholder='<iframe src="https://yandex.kz/map-widget/v1/..."></iframe> или https://2gis.kz/almaty/...'
                  value={draftContent.mapEmbed}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, mapEmbed: e.target.value })
                  }
                />
              </label>
              <label className="f2">
                Подпись на карте / карточке
                <input
                  maxLength={160}
                  placeholder="Например: Алматы, промзона / база спецтехники"
                  value={draftContent.mapCaption}
                  onChange={(e) =>
                    setDraftContent({ ...draftContent, mapCaption: e.target.value })
                  }
                />
              </label>

              <div className="f2">
                <p className="mu m-0 mb-2 text-[13px]">Предпросмотр карты:</p>
                {previewMap.mode === 'iframe' ? (
                  <div className="map-box">
                    <iframe
                      src={previewMap.url}
                      title={draftContent.mapCaption || 'Предпросмотр карты'}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      allowFullScreen
                    />
                  </div>
                ) : previewMap.mode === 'link' ? (
                  <div className="map-link-card">
                    <h3>{draftContent.mapCaption || 'Мы на карте'}</h3>
                    <p>{draftContacts.address}</p>
                    <a
                      className="btn sm"
                      href={previewMap.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Открыть на карте
                    </a>
                  </div>
                ) : (
                  <div className="sync-msg">
                    {draftContent.mapEmbed.trim()
                      ? 'Используйте корректную ссылку https:// или HTML-код <iframe> с https://.'
                      : 'Карта пока не задана — на сайте отображается стандартная заглушка.'}
                  </div>
                )}
              </div>

              <div className="f2 row mt-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onSiteContentSave(draftContent);
                    onToast('Контент и карта сохранены');
                  }}
                >
                  Сохранить контент и карту
                </button>
                <button
                  type="button"
                  className="btn g sm"
                  onClick={() => {
                    onSiteContentReset();
                    onToast('Контент сброшен к стандартным значениям');
                  }}
                >
                  Сбросить к стандартным
                </button>
              </div>
              <p className="mu f2 m-0 text-[13px]">
                Изменения из админки сохраняются в этом браузере. Чтобы их видели <b>все</b>{' '}
                посетители сайта с любых устройств, добавьте эти же поля во вкладку «Настройки» в
                Таблице №1.
              </p>
            </div>
          </div>
        );
      })()}

      {tab === 'obj' && (
        <div>
          <div className="cd mb-[14px]">
            <label className="up2">
              Загрузить фото с телефона или компьютера
              <input type="file" accept="image/*" multiple onChange={(e) => void handleFileUpload(e)} />
            </label>
            <p className="mu mt-[6px] mb-[14px]">
              {uploadStatus ||
                'Фото автоматически сжимаются и сразу появляются в галерее. Сейчас загружены реальные фото объектов.'}
            </p>
            <div className="ar cn m-0 p-3">
              <label>
                Или ссылка на фото (https://)
                <input
                  placeholder="https://..."
                  value={imgUrl}
                  onChange={(e) => setImgUrl(e.target.value)}
                />
              </label>
              <label>
                Подпись к объекту
                <input
                  maxLength={120}
                  placeholder="Например: Котлован на Аль-Фараби"
                  value={imgCap}
                  onChange={(e) => setImgCap(e.target.value)}
                />
              </label>
              <div className="f2 row">
                <button type="button" className="btn sm" onClick={handleAddPhotoUrl}>
                  Добавить по ссылке
                </button>
                <button
                  type="button"
                  className="btn g sm"
                  onClick={() => {
                    onResetObjects();
                    onToast('Восстановлены 8 реальных фото');
                  }}
                >
                  Восстановить 8 фото с сайта
                </button>
              </div>
            </div>
          </div>

          <p className="mu mt-[10px] mb-[12px]">
            Ниже можно редактировать названия объектов на русском (RU) и казахском (KZ).
            Изменения сохраняются в этом браузере — чтобы обновить подписи для всех
            посетителей на сайте, пришлите новые названия, и мы обновим их в коде.
          </p>

          {objects.length ? (
            objects.map((o, idx) => (
              <div key={o.id} className="ar ap" data-c="objects" data-id={o.id}>
                <img src={withBase(safeImageSrc(o.src))} alt={o.caption} />
                <div className="grid gap-[8px]">
                  <label>
                    Название объекта #{idx + 1} (RU)
                    <input
                      maxLength={120}
                      placeholder="Например: Экскаватор SDLG на разработке котлована"
                      value={o.caption}
                      onChange={(e) => {
                        const val = e.target.value;
                        onObjectsChange(
                          objects.map((x) => (x.id === o.id ? { ...x, caption: val } : x))
                        );
                      }}
                    />
                  </label>
                  <label>
                    Название объекта #{idx + 1} (KZ)
                    <input
                      maxLength={120}
                      placeholder="Мысалы: Котлован қазудағы SDLG экскаваторы"
                      value={o.captionKz || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        onObjectsChange(
                          objects.map((x) => (x.id === o.id ? { ...x, captionKz: val } : x))
                        );
                      }}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className={`dl${armedId === `obj-${o.id}` ? ' arm' : ''}`}
                  onClick={() =>
                    armAction(`obj-${o.id}`, () => {
                      onObjectsChange(objects.filter((x) => x.id !== o.id));
                      onToast('Удалено');
                    })
                  }
                >
                  {armedId === `obj-${o.id}` ? 'Точно удалить?' : 'Удалить'}
                </button>
              </div>
            ))
          ) : (
            <p className="mu">Фото пока нет: нажмите «Восстановить 8 фото с сайта».</p>
          )}
        </div>
      )}

      {tab === 'con' && (
        <div>
          <div className="ar cn">
            <label>
              Телефон 1
              <input
                maxLength={60}
                value={draftContacts.phone1}
                onChange={(e) => setDraftContacts({ ...draftContacts, phone1: e.target.value })}
              />
            </label>
            <label>
              Телефон 2
              <input
                maxLength={60}
                value={draftContacts.phone2}
                onChange={(e) => setDraftContacts({ ...draftContacts, phone2: e.target.value })}
              />
            </label>
            <label>
              WhatsApp 1 (цифры, напр. 77758062893)
              <input
                maxLength={30}
                value={draftContacts.wa1}
                onChange={(e) => setDraftContacts({ ...draftContacts, wa1: e.target.value })}
              />
            </label>
            <label>
              WhatsApp 2 (цифры, напр. 77752058781)
              <input
                maxLength={30}
                value={draftContacts.wa2}
                onChange={(e) => setDraftContacts({ ...draftContacts, wa2: e.target.value })}
              />
            </label>
            <label className="f2">
              Apps Script URL для автозаписи заявок в Таблицу №2
              <input
                maxLength={300}
                placeholder="https://script.google.com/macros/s/.../exec"
                value={draftContacts.sheetUrl}
                onChange={(e) => setDraftContacts({ ...draftContacts, sheetUrl: e.target.value })}
              />
            </label>
            <label>
              Ссылка на Таблицу №1 (цены / редактирование)
              <input
                maxLength={300}
                value={draftContacts.editSheetUrl}
                onChange={(e) =>
                  setDraftContacts({ ...draftContacts, editSheetUrl: e.target.value })
                }
              />
            </label>
            <label>
              Ссылка на Таблицу №2 (заявки)
              <input
                maxLength={300}
                value={draftContacts.leadsSheetUrl}
                onChange={(e) =>
                  setDraftContacts({ ...draftContacts, leadsSheetUrl: e.target.value })
                }
              />
            </label>
            <label>
              Адрес
              <input
                maxLength={200}
                value={draftContacts.address}
                onChange={(e) => setDraftContacts({ ...draftContacts, address: e.target.value })}
              />
            </label>
            <label>
              График работы
              <input
                maxLength={120}
                value={draftContacts.hours}
                onChange={(e) => setDraftContacts({ ...draftContacts, hours: e.target.value })}
              />
            </label>
            <label className="f2">
              Instagram (ссылка https://)
              <input
                maxLength={200}
                value={draftContacts.instagram}
                onChange={(e) => setDraftContacts({ ...draftContacts, instagram: e.target.value })}
              />
            </label>
            <label className="f2">
              Реквизиты и документы
              <textarea
                rows={3}
                maxLength={600}
                value={draftContacts.requisites}
                onChange={(e) => setDraftContacts({ ...draftContacts, requisites: e.target.value })}
              />
            </label>
            <div className="f2 row">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onContactsSave(draftContacts);
                  onToast('Контакты сохранены');
                }}
              >
                Сохранить контакты
              </button>
              <button
                type="button"
                className="btn g sm"
                disabled={webhookTest.loading}
                onClick={() => void handleTestWebhook()}
              >
                {webhookTest.loading ? 'Проверка…' : 'Проверить связь с Таблицей №2'}
              </button>
              <a
                className="btn g sm"
                href={safeHttpUrl(draftContacts.editSheetUrl) || '#'}
                target="_blank"
                rel="noopener noreferrer"
              >
                Таблица №1 (цены)
              </a>
              <a
                className="btn g sm"
                href={safeHttpUrl(draftContacts.leadsSheetUrl) || '#'}
                target="_blank"
                rel="noopener noreferrer"
              >
                Таблица №2 (заявки)
              </a>
            </div>
            {webhookTest.msg && (
              <div className={`f2 sync-msg ${webhookTest.ok ? 'ok' : 'err'}`}>
                {webhookTest.msg}
              </div>
            )}
          </div>

          <div className="cd mt-[14px]">
            <div className="row items-center justify-between">
              <h3 className="adm-sec-title m-0">
                Как подключить автозапись заявок в Таблицу №2 (Apps Script)
              </h3>
              <div className="row">
                <button type="button" className="btn g sm" onClick={handleDownloadGuide}>
                  Скачать инструкцию (.md)
                </button>
                <button type="button" className="btn sm" onClick={() => void handleCopyScript()}>
                  {scriptCopied ? 'Скопировано' : 'Копировать код'}
                </button>
              </div>
            </div>
            <ol className="adm-steps">
              <li>
                Откройте <b>Таблицу №2 (заявки)</b> → меню <b>Расширения → Apps Script</b>.
              </li>
              <li>Удалите всё, что там написано, вставьте код ниже и сохраните (Ctrl+S).</li>
              <li>
                Нажмите <b>Начать развёртывание → Новое развёртывание</b> → тип{' '}
                <b>Веб-приложение</b>.
              </li>
              <li>
                Укажите: Запуск от имени <b>«Я»</b>, У кого есть доступ <b>«Все» (Anyone)</b> →
                Развернуть и разрешите доступ.
              </li>
              <li>
                Скопируйте ссылку вида <b>https://script.google.com/macros/s/.../exec</b> и вставьте
                в поле выше (или в переменную окружения <b>LEADS_WEBHOOK_URL</b> на сервере, чтобы
                заявки шли от всех посетителей).
              </li>
              <li>Нажмите <b>«Проверить связь с Таблицей №2»</b> — строка при проверке не создаётся.</li>
            </ol>
            <pre className="code-box">{APPS_SCRIPT_SNIPPET}</pre>
          </div>

          <div className="cd mt-[14px]">
            <h3 className="adm-sec-title">
              Как редактировать контакты, тексты и карту через Таблицу №1
            </h3>
            <p className="mu m-0 text-[14px]">
              Лист <b>«Все»</b> уже подключён и автоматически обновляет каталог и цены. Чтобы
              менять остальные данные сайта прямо из Таблицы №1 для всех посетителей, создайте
              новую вкладку с названием <b>Настройки</b> и двумя колонками: <b>Ключ</b> (столбец A)
              и <b>Значение</b> (столбец B). Поддерживаемые ключи:
            </p>
            <div className="kv-grid">
              {SHEET1_SETTINGS_KEYS.map(([k, hint]) => (
                <span key={k}>
                  <b>{k}</b> — {hint}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'req' && (
        <div>
          <div className="cd mb-[14px]">
            <div className="row items-center justify-between">
              <div>
                <h3 className="mb-1">
                  Заявки с сайта ({leads.length}
                  {newLeadsCount ? `, новых: ${newLeadsCount}` : ''})
                </h3>
                <p className="mu m-0 text-[14px]">
                  {webhookConfiguredOnServer || draftContacts.sheetUrl
                    ? 'Вебхук Google Apps Script указан — новые заявки отправляются в Таблицу №2 и сохраняются локально. Проверить связь можно во вкладке «Контакты и график».'
                    : 'Чтобы заявки автоматически записывались в Таблицу №2, настройте Google Apps Script по инструкции во вкладке «Контакты и график». Сейчас заявки сохраняются здесь и доступны в CSV.'}
                </p>
              </div>
              <div className="row">
                <a
                  className="btn g sm"
                  href={safeHttpUrl(contacts.leadsSheetUrl) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Открыть Таблицу №2
                </a>
                <button
                  type="button"
                  className="btn sm"
                  disabled={!leads.length}
                  onClick={handleDownloadCsv}
                >
                  Экспорт CSV (Google Таблица)
                </button>
                <button
                  type="button"
                  className={`dl${armedId === 'clr-leads' ? ' arm' : ''}`}
                  disabled={!leads.length}
                  onClick={() =>
                    armAction('clr-leads', () => {
                      onLeadsChange([]);
                      onToast('Список заявок очищен');
                    })
                  }
                >
                  {armedId === 'clr-leads' ? 'Точно очистить?' : 'Очистить список'}
                </button>
              </div>
            </div>
          </div>

          {!leads.length ? (
            <div className="cd">
              <p className="mu m-0">
                Заявок пока нет. Как только клиент отправит форму, заявка появится здесь с датой,
                источником и статусом.
              </p>
            </div>
          ) : (
            <div className="tb">
              <table>
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Имя</th>
                    <th>Телефон</th>
                    <th>Услуга и детали</th>
                    <th>Источник</th>
                    <th>Статус</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {leads.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td>
                        <b>{r.name}</b>
                      </td>
                      <td>
                        <a href={`tel:${sanitizePhoneTel(r.phone)}`}>{r.phone}</a>
                      </td>
                      <td>
                        <b>{r.service}</b>
                        {r.details && (
                          <>
                            <br />
                            <small className="mu">{r.details}</small>
                          </>
                        )}
                      </td>
                      <td>{r.source}</td>
                      <td>
                        <select
                          value={r.status}
                          className="p-2 text-[13px]"
                          onChange={(e) => {
                            const status = e.target.value as LeadStatus;
                            onLeadsChange(
                              leads.map((x) => (x.id === r.id ? { ...x, status } : x))
                            );
                            onToast('Статус обновлён');
                          }}
                        >
                          {LEAD_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`dl p-2${armedId === `lead-${r.id}` ? ' arm' : ''}`}
                          onClick={() =>
                            armAction(`lead-${r.id}`, () => {
                              onLeadsChange(leads.filter((x) => x.id !== r.id));
                              onToast('Удалено');
                            })
                          }
                        >
                          {armedId === `lead-${r.id}` ? 'Точно?' : 'Удалить'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
