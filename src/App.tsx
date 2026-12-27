import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AdminPanel, type SiteContacts } from './components/AdminPanel';
import { LeadForm } from './components/LeadForm';
import { PartnersSection } from './components/PartnersSection';
import { CAT_MAP, FAQ_ITEMS, RU_KZ_TEXT, type Lang } from './lib/i18n';
import {
  CLIENT_DEFAULT_WEBHOOK_URL,
  fetchCatalogWithFallback,
  submitLeadWithFallback,
  withBase,
} from './lib/sheetClient';
import {
  CATALOG_CATEGORIES,
  DEFAULT_CATALOG,
  DEFAULT_LEADS_WEBHOOK_URL,
  DEFAULT_OBJECTS,
  DEFAULT_SITE_CONTENT,
  EDIT_SHEET_URL,
  LEADS_SHEET_URL,
  buildWhatsAppUrl,
  digitsOnly,
  isAppsScriptUrl,
  parseMapEmbedInput,
  safeHttpUrl,
  safeImageSrc,
  sanitizePhoneTel,
  type CatalogItem,
  type LeadRecord,
  type ObjectPhoto,
  type SiteContent,
  type SiteSettingsPatch,
} from './utils/sheets';

const K_CAT = 'gp_catalog';
const K_CAT_LOCK = 'gp_catalog_manual';
const K_OBJ = 'gp_objects';
const K_CON = 'gp_contacts';
const K_CNT = 'gp_content';
const K_CNT_LOCK = 'gp_content_manual';
const K_REQ = 'gp_leads';
const K_LANG = 'gp_lang';

const LOGO_SRC = withBase('/assets/logo.jpg');

const DEFAULT_CONTACTS: SiteContacts = {
  phone1: '+7 (775) 806-28-93',
  phone2: '+7 (775) 205-87-81',
  wa1: '77758062893',
  wa2: '77752058781',
  editSheetUrl: EDIT_SHEET_URL,
  leadsSheetUrl: LEADS_SHEET_URL,
  sheetUrl: DEFAULT_LEADS_WEBHOOK_URL,
  address: 'г. Алматы, БЦ «Станица», улица Чаплина 66/71, офис 223.1',
  hours: 'приём заявок 24/7',
  requisites: 'Договор, счёт-фактура, НДС, ЭДО — по запросу.',
  instagram: 'https://www.instagram.com/genpodryad.kz',
};

const SRC_NAMES: Record<string, string> = {
  home: 'Главная',
  kotlovany: 'Котлованы',
  vyvoz: 'Вывоз мусора',
  materialy: 'Инертные материалы',
  dostavka: 'Доставка и оплата',
  obekty: 'Объекты',
  about: 'О компании',
  contacts: 'Контакты',
};

type ViewId = 'home' | 'kotlovany' | 'vyvoz' | 'materialy' | 'obekty' | 'about' | 'admin';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function formatPrice(n: number): string {
  return `${Number(n || 0).toLocaleString('ru-RU')} ₸`;
}

function renderWithEm(template: string): ReactNode {
  const parts = template.split(/(<em>.*?<\/em>)/g);
  return parts.map((part, idx) => {
    const match = part.match(/^<em>(.*?)<\/em>$/);
    if (match) return <em key={idx}>{match[1]}</em>;
    return part;
  });
}

function MarqueeTrack({ items }: { items: string[] }) {
  return (
    <>
      {[0, 1, 2, 3].map((dup) => (
        <div key={dup}>
          {items.map((item, i) => (
            <Fragment key={`${dup}-${i}`}>
              <span>{item}</span>
              <span>•</span>
            </Fragment>
          ))}
        </div>
      ))}
    </>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.6 14.1c-.24.68-1.38 1.3-1.9 1.38-.49.07-1.1.1-1.78-.11-.41-.13-.94-.31-1.61-.6-2.84-1.23-4.69-4.08-4.83-4.27-.14-.19-1.15-1.53-1.15-2.92s.73-2.07.99-2.36c.26-.28.56-.35.75-.35h.54c.17 0 .4-.07.63.48.24.57.8 1.96.87 2.1.07.14.12.31.02.5-.1.19-.14.31-.28.47-.14.17-.3.37-.43.5-.14.14-.29.29-.12.57.16.28.73 1.2 1.56 1.94 1.07.95 1.97 1.25 2.25 1.39.28.14.44.12.6-.07.17-.19.7-.81.89-1.09.19-.28.37-.24.63-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

function FaqList({ lang }: { lang: Lang }) {
  const items = FAQ_ITEMS[lang];
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const bodyRefs = useRef<Array<HTMLDivElement | null>>([]);

  return (
    <div className="rv faq">
      {items.map(([q, a], idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={q} className={`fq${isOpen ? ' open' : ''}`}>
            <button type="button" onClick={() => setOpenIdx(isOpen ? null : idx)}>
              {q}
            </button>
            <div
              className="a"
              ref={(el) => {
                bodyRefs.current[idx] = el;
              }}
              style={{
                height: isOpen ? `${bodyRefs.current[idx]?.scrollHeight || 0}px` : '0px',
              }}
            >
              <div>{a}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem(K_LANG) === 'kz' ? 'kz' : 'ru';
    } catch {
      return 'ru';
    }
  });
  const [view, setView] = useState<ViewId>('home');
  const [activeNav, setActiveNav] = useState<string>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [curtainGo, setCurtainGo] = useState(false);
  const [scrollUpVisible, setScrollUpVisible] = useState(false);

  const [catalog, setCatalog] = useState<CatalogItem[]>(() => {
    const saved = loadJson<CatalogItem[] | null>(K_CAT, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_CATALOG;
  });
  const [homeCat, setHomeCat] = useState<string>('Все');
  const [allCat, setAllCat] = useState<string>('Все');

  const [objects, setObjects] = useState<ObjectPhoto[]>(() => {
    const saved = loadJson<ObjectPhoto[] | null>(K_OBJ, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_OBJECTS;
  });

  const [contacts, setContacts] = useState<SiteContacts>(() => {
    const saved = loadJson<Partial<SiteContacts>>(K_CON, {});
    const merged = { ...DEFAULT_CONTACTS, ...saved };
    if (!merged.address || merged.address === 'добавим из данных компании') {
      merged.address = DEFAULT_CONTACTS.address;
    }
    if (
      !merged.requisites ||
      merged.requisites === 'Название, БИН, банк и документы добавим из данных компании.'
    ) {
      merged.requisites = DEFAULT_CONTACTS.requisites;
    }
    return merged;
  });

  const [siteContent, setSiteContent] = useState<SiteContent>(() => ({
    ...DEFAULT_SITE_CONTENT,
    ...loadJson<Partial<SiteContent>>(K_CNT, {}),
  }));

  const [leads, setLeads] = useState<LeadRecord[]>(() =>
    loadJson<LeadRecord[]>(K_REQ, [])
  );

  const [syncStatus, setSyncStatus] = useState<{
    source: 'google-sheets' | 'fallback' | 'local';
    updatedAt: string;
    error?: string;
    syncing: boolean;
  }>({
    source: 'local',
    updatedAt: '',
    syncing: false,
  });
  const [settingsFoundInSheet, setSettingsFoundInSheet] = useState(false);
  const [webhookConfiguredOnServer, setWebhookConfiguredOnServer] = useState(false);

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [leadModalService, setLeadModalService] = useState('');
  const [callModal, setCallModal] = useState<{
    open: boolean;
    title: string;
    sub: string;
    waText: string | null;
  }>({ open: false, title: 'Позвонить', sub: '', waText: null });
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastOn, setToastOn] = useState(false);

  const pgRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef<HTMLDivElement | null>(null);
  const introPctRef = useRef<HTMLSpanElement | null>(null);
  const scrollUpRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const scrollKillRef = useRef(0);
  const statsAnimatedRef = useRef(false);
  const t = RU_KZ_TEXT[lang];

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastOn(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastOn(false), 2000);
  }, []);

  const smoothTo = useCallback((y: number, duration?: number) => {
    const start = window.scrollY;
    const change = Math.max(0, y) - start;
    const d = duration || Math.min(1900, Math.max(1000, Math.abs(change) * 0.7));
    const id = ++scrollKillRef.current;
    const t0 = performance.now();
    const ease = (p: number) =>
      p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const step = (now: number) => {
      const p = Math.min((now - t0) / d, 1);
      window.scrollTo(0, start + change * ease(p));
      if (p < 1 && id === scrollKillRef.current) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, []);

  const handleSetLang = useCallback((next: Lang) => {
    setLang(next);
    document.documentElement.lang = next === 'kz' ? 'kk' : 'ru';
    try {
      localStorage.setItem(K_LANG, next);
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'kz' ? 'kk' : 'ru';
  }, [lang]);

  // Sync live catalog from Google Sheet #1 via backend proxy
  const syncFromSheet = useCallback(
    async (force = false) => {
      setSyncStatus((prev) => ({ ...prev, syncing: true }));
      try {
        const data = await fetchCatalogWithFallback(force);
        setSettingsFoundInSheet(Boolean(data.settingsFound));

        const patch = data.siteSettings;
        if (patch && Object.keys(patch).length > 0) {
          const isContentLocked = (() => {
            try {
              return localStorage.getItem(K_CNT_LOCK) === '1';
            } catch {
              return false;
            }
          })();
          if (force || !isContentLocked) {
            const contactPatch: Partial<SiteContacts> = {};
            if (patch.phone1) contactPatch.phone1 = patch.phone1;
            if (patch.phone2) contactPatch.phone2 = patch.phone2;
            if (patch.wa1) contactPatch.wa1 = patch.wa1;
            if (patch.wa2) contactPatch.wa2 = patch.wa2;
            if (patch.address) contactPatch.address = patch.address;
            if (patch.hours) contactPatch.hours = patch.hours;
            if (patch.requisites) contactPatch.requisites = patch.requisites;
            if (patch.instagram) contactPatch.instagram = patch.instagram;
            if (Object.keys(contactPatch).length > 0) {
              setContacts((prev) => {
                const next = { ...prev, ...contactPatch };
                saveJson(K_CON, next);
                return next;
              });
            }

            const contentPatch: Partial<SiteContent> = {};
            if (patch.deliveryZone) contentPatch.deliveryZone = patch.deliveryZone;
            if (patch.deliveryPrice) contentPatch.deliveryPrice = patch.deliveryPrice;
            if (patch.deliveryTerms) contentPatch.deliveryTerms = patch.deliveryTerms;
            if (patch.paymentMethods) contentPatch.paymentMethods = patch.paymentMethods;
            if (patch.kotPrice) contentPatch.kotPrice = patch.kotPrice;
            if (patch.fleetModels) contentPatch.fleetModels = patch.fleetModels;
            if (patch.vyvozPrice) contentPatch.vyvozPrice = patch.vyvozPrice;
            if (patch.truckCapacity) contentPatch.truckCapacity = patch.truckCapacity;
            if (patch.wasteDestination) contentPatch.wasteDestination = patch.wasteDestination;
            if (patch.wasteExcluded) contentPatch.wasteExcluded = patch.wasteExcluded;
            if (patch.mapEmbed) contentPatch.mapEmbed = patch.mapEmbed;
            if (patch.mapCaption) contentPatch.mapCaption = patch.mapCaption;
            if (typeof patch.hidePrices === 'string') contentPatch.hidePrices = patch.hidePrices;
            if (Object.keys(contentPatch).length > 0) {
              setSiteContent((prev) => {
                const next = { ...prev, ...contentPatch };
                saveJson(K_CNT, next);
                return next;
              });
            }

            if (force) {
              try {
                localStorage.removeItem(K_CNT_LOCK);
              } catch {
                // ignore
              }
            }
          }
        }

        if (Array.isArray(data.items) && data.items.length > 0) {
          const isManual = (() => {
            try {
              return localStorage.getItem(K_CAT_LOCK) === '1';
            } catch {
              return false;
            }
          })();
          if (force || !isManual) {
            setCatalog(data.items);
            saveJson(K_CAT, data.items);
            if (force) {
              try {
                localStorage.removeItem(K_CAT_LOCK);
              } catch {
                // ignore
              }
            }
          }
          setSyncStatus({
            source: data.source || 'fallback',
            updatedAt: data.updatedAt || new Date().toISOString(),
            error: data.error,
            syncing: false,
          });
          if (force) {
            showToast(
              data.source === 'google-sheets'
                ? data.settingsFound
                  ? `Прайс (${data.items.length} поз.) и Настройки обновлены`
                  : `Прайс обновлён (${data.items.length} поз.)`
                : 'Таблица временно недоступна'
            );
          }
        } else {
          setSyncStatus((prev) => ({
            ...prev,
            source: 'fallback',
            syncing: false,
            error: data.error || 'Пустая таблица',
          }));
        }
      } catch (err) {
        setSyncStatus((prev) => ({
          ...prev,
          source: 'fallback',
          syncing: false,
          error: err instanceof Error ? err.message : 'Ошибка сети',
        }));
      }
    },
    [showToast]
  );

  useEffect(() => {
    void syncFromSheet(false);
    if (isAppsScriptUrl(CLIENT_DEFAULT_WEBHOOK_URL)) {
      setWebhookConfiguredOnServer(true);
    }
    fetch('/api/config')
      .then((r) =>
        r.ok && (r.headers.get('content-type') || '').includes('application/json')
          ? r.json()
          : null
      )
      .then((cfg: { webhookConfigured?: boolean } | null) => {
        if (cfg?.webhookConfigured) setWebhookConfiguredOnServer(true);
      })
      .catch(() => {});
  }, [syncFromSheet]);

  // Intro preloader animation (exact timings preserved)
  useEffect(() => {
    const t0 = performance.now();
    let last = -1;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min((now - t0) / 1900, 1);
      const v = Math.round(100 * (1 - Math.pow(1 - p, 3)));
      if (v !== last) {
        if (introPctRef.current) introPctRef.current.textContent = `${v}%`;
        last = v;
      }
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const rmTimer = window.setTimeout(() => setShowIntro(false), 3400);
    const ldTimer = window.setTimeout(() => document.body.classList.remove('ld'), 3600);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(rmTimer);
      window.clearTimeout(ldTimer);
    };
  }, []);

  // Hash routing with curtain animation (exact timings preserved)
  const applyRoute = useCallback(() => {
    const raw = window.location.hash.slice(1) || 'home';
    const params = new URLSearchParams(window.location.search);
    const isStaffQuery = params.get('staff') === '1' || params.get('admin') === '1';
    const isContacts = raw === 'contacts';
    const isDelivery = raw === 'dostavka';
    let targetView: ViewId = 'home';
    if (isContacts) targetView = 'about';
    else if (isDelivery) targetView = 'materialy';
    else if (raw === 'admin' || raw === 'staff' || (raw === 'home' && isStaffQuery)) {
      targetView = 'admin';
    } else if (
      raw === 'kotlovany' ||
      raw === 'vyvoz' ||
      raw === 'materialy' ||
      raw === 'obekty' ||
      raw === 'about'
    ) {
      targetView = raw;
    }
    setView(targetView);
    setActiveNav(isContacts ? 'contacts' : isDelivery ? 'dostavka' : targetView);
    setMenuOpen(false);

    if (isContacts) {
      window.setTimeout(() => {
        const ct = document.getElementById('ct');
        if (ct) smoothTo(ct.getBoundingClientRect().top + window.scrollY - 120);
      }, 400);
    } else if (isDelivery) {
      window.setTimeout(() => {
        const dlv = document.getElementById('dlv');
        if (dlv) smoothTo(dlv.getBoundingClientRect().top + window.scrollY - 100);
      }, 400);
    } else {
      window.scrollTo(0, 0);
    }
  }, [smoothTo]);

  useEffect(() => {
    applyRoute();
    const onHash = () => {
      setCurtainGo(false);
      requestAnimationFrame(() => {
        setCurtainGo(true);
      });
      window.setTimeout(applyRoute, 430);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [applyRoute]);

  // Global scroll progress, parallax, wheel/touch cancel, spotlight hover, button ripple (exact behavior)
  useEffect(() => {
    let scrollRaf = 0;
    let pointerRaf = 0;
    let lastCard: HTMLElement | null = null;
    let lastRect: DOMRect | null = null;
    let pointerX = 0;
    let pointerY = 0;
    let pendingCard: HTMLElement | null = null;
    let cachedVh = window.innerHeight;

    const refreshMetrics = () => {
      cachedVh = window.innerHeight;
      lastRect = null;
    };

    const onScroll = () => {
      lastRect = null;
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        const y = window.scrollY;
        const max = Math.max(0, document.documentElement.scrollHeight - cachedVh);
        if (pgRef.current) {
          pgRef.current.style.setProperty('--p', String(max > 0 ? y / max : 0));
        }
        const showUp = y > 600;
        if (showUp !== scrollUpRef.current) {
          scrollUpRef.current = showUp;
          setScrollUpVisible(showUp);
        }
      });
    };
    const killSmooth = () => {
      scrollKillRef.current += 1;
    };
    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest('.mc, .cd.sp') as HTMLElement | null;
      if (!card) {
        lastCard = null;
        lastRect = null;
        pendingCard = null;
        return;
      }
      pendingCard = card;
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (pointerRaf) return;
      pointerRaf = requestAnimationFrame(() => {
        pointerRaf = 0;
        if (!pendingCard) return;
        if (pendingCard !== lastCard || !lastRect) {
          lastCard = pendingCard;
          lastRect = pendingCard.getBoundingClientRect();
        }
        pendingCard.style.setProperty('--mx', `${pointerX - lastRect.left}px`);
        pendingCard.style.setProperty('--my', `${pointerY - lastRect.top}px`);
      });
    };
    const onClickRipple = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('.btn') as HTMLElement | null;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const s = document.createElement('b');
      s.style.left = `${e.clientX - r.left - 5}px`;
      s.style.top = `${e.clientY - r.top - 5}px`;
      btn.appendChild(s);
      window.setTimeout(() => s.remove(), 700);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLeadModalOpen(false);
        setCallModal((prev) => ({ ...prev, open: false }));
      }
    };

    window.addEventListener('resize', refreshMetrics, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', killSmooth, { passive: true });
    window.addEventListener('touchstart', killSmooth, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('click', onClickRipple);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      if (pointerRaf) cancelAnimationFrame(pointerRaf);
      window.removeEventListener('resize', refreshMetrics);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', killSmooth);
      window.removeEventListener('touchstart', killSmooth);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('click', onClickRipple);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Reveal observer re-binds on view switch so newly active views animate identically
  useEffect(() => {
    const activeView = document.getElementById(`v-${view}`);
    if (!activeView) return undefined;
    const els = Array.from(activeView.querySelectorAll('.rv'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('on'));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            el.classList.add('on');
            window.setTimeout(() => el.classList.add('done'), 1800);
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => {
      if (!el.classList.contains('on')) io.observe(el);
    });
    return () => io.disconnect();
  }, [view]);

  // Hero counter animation (exact timings preserved)
  useEffect(() => {
    const host = statsRef.current;
    if (!host || statsAnimatedRef.current) return undefined;
    const runCount = (el: HTMLElement) => {
      const n = Number(el.dataset.n || 0);
      const s = el.dataset.s || '';
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - t0) / 800, 1);
        const v = Math.round(n * (1 - Math.pow(1 - p, 3)));
        el.textContent = v + (p < 1 ? '' : s);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const trigger = () => {
      if (statsAnimatedRef.current) return;
      statsAnimatedRef.current = true;
      const delay = document.body.classList.contains('ld') ? 2800 : 100;
      host.querySelectorAll('b[data-n]').forEach((b) => {
        window.setTimeout(() => runCount(b as HTMLElement), delay);
      });
    };
    if (!('IntersectionObserver' in window)) {
      trigger();
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((x) => x.isIntersecting)) {
        trigger();
        io.disconnect();
      }
    });
    io.observe(host);
    return () => io.disconnect();
  }, []);

  const wa1 = digitsOnly(contacts.wa1) || '77758062893';
  const wa2 = digitsOnly(contacts.wa2) || '77752058781';
  const defaultWaText = 'Здравствуйте! Хочу заказать услугу на genpodryad.kz';
  const wa1Href = buildWhatsAppUrl(defaultWaText, wa1);
  const tel1Href = `tel:${sanitizePhoneTel(contacts.phone1)}`;
  const tel2Href = `tel:${sanitizePhoneTel(contacts.phone2)}`;
  const igHref = safeHttpUrl(contacts.instagram) || 'https://www.instagram.com/genpodryad.kz';

  const openCallModal = useCallback((title: string, sub: string, waText: string | null) => {
    setCallModal({ open: true, title, sub, waText });
  }, []);

  const openOrderModal = useCallback(
    (itemLabel: string) => {
      const label = itemLabel.trim();
      openCallModal(
        label ? `${lang === 'kz' ? 'Тапсырыс' : 'Заказать'}: ${label}` : lang === 'kz' ? 'Байланысу' : 'Связаться',
        lang === 'kz' ? 'Қоңырау шалыңыз немесе WhatsApp-қа жазыңыз' : 'Позвоните или напишите в WhatsApp',
        label ? `Здравствуйте! Хочу заказать: ${label}` : defaultWaText
      );
    },
    [lang, openCallModal]
  );

  async function copyPhone(value: string) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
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
    setCopiedPhone(ok ? value : 'fail');
    window.setTimeout(() => setCopiedPhone(null), 1800);
  }

  const handleLeadSubmit = useCallback(
    async (payload: {
      name: string;
      phone: string;
      service: string;
      details: string;
      source: string;
    }): Promise<{ forwarded: boolean }> => {
      const lead: LeadRecord = {
        id: `l${Date.now()}`,
        date: new Date().toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        name: payload.name,
        phone: payload.phone,
        service: payload.service,
        details: payload.details,
        source: payload.source,
        status: 'Новая',
      };
      setLeads((prev) => {
        const next = [lead, ...prev];
        saveJson(K_REQ, next);
        return next;
      });

      return await submitLeadWithFallback(lead, contacts.sheetUrl);
    },
    [contacts.sheetUrl]
  );

  const sortedCatalog = useMemo(
    () => [...catalog].sort((a, b) => (a.order || 0) - (b.order || 0)),
    [catalog]
  );

  const homeItems = useMemo(() => {
    const filtered =
      homeCat === 'Все' ? sortedCatalog : sortedCatalog.filter((m) => m.cat === homeCat);
    return homeCat === 'Все' ? filtered.slice(0, 8) : filtered;
  }, [sortedCatalog, homeCat]);

  const allItems = useMemo(
    () => (allCat === 'Все' ? sortedCatalog : sortedCatalog.filter((m) => m.cat === allCat)),
    [sortedCatalog, allCat]
  );

  const visibleObjects = useMemo(
    () => objects.filter((o) => Boolean(safeImageSrc(o.src))),
    [objects]
  );

  const handleNavClick = (hash: string) => {
    setMenuOpen(false);
    if (window.location.hash === hash) {
      if (hash === '#contacts') {
        const ct = document.getElementById('ct');
        if (ct) smoothTo(ct.getBoundingClientRect().top + window.scrollY - 120);
      } else if (hash === '#dostavka') {
        const dlv = document.getElementById('dlv');
        if (dlv) smoothTo(dlv.getBoundingClientRect().top + window.scrollY - 100);
      } else {
        smoothTo(0);
      }
    }
  };

  const renderGallery = () =>
    visibleObjects.map((o) => (
      <div key={o.id} className="ph">
        <img
          className="im"
          src={withBase(safeImageSrc(o.src))}
          alt={lang === 'kz' ? o.captionKz || o.caption : o.caption}
          loading="lazy"
          decoding="async"
        />
        <span>{lang === 'kz' ? o.captionKz || o.caption : o.caption}</span>
      </div>
    ));

  const callNumbers = [
    { label: contacts.phone1, href: tel1Href },
    { label: contacts.phone2, href: tel2Href },
  ];

  const handleCatalogChange = (next: CatalogItem[]) => {
    setCatalog(next);
    saveJson(K_CAT, next);
    try {
      localStorage.setItem(K_CAT_LOCK, '1');
    } catch {
      // ignore
    }
  };

  const handleResetCatalog = () => {
    setCatalog(DEFAULT_CATALOG);
    saveJson(K_CAT, DEFAULT_CATALOG);
    try {
      localStorage.removeItem(K_CAT_LOCK);
    } catch {
      // ignore
    }
    void syncFromSheet(true);
  };

  const handleObjectsChange = (next: ObjectPhoto[]) => {
    setObjects(next);
    if (!saveJson(K_OBJ, next)) {
      showToast('Недостаточно памяти браузера');
    }
  };

  const handleContactsSave = (next: SiteContacts) => {
    setContacts(next);
    saveJson(K_CON, next);
    try {
      localStorage.setItem(K_CNT_LOCK, '1');
    } catch {
      // ignore
    }
  };

  const handleSiteContentSave = (next: SiteContent) => {
    setSiteContent(next);
    saveJson(K_CNT, next);
    try {
      localStorage.setItem(K_CNT_LOCK, '1');
    } catch {
      // ignore
    }
  };

  const handleSiteContentReset = () => {
    setSiteContent(DEFAULT_SITE_CONTENT);
    saveJson(K_CNT, DEFAULT_SITE_CONTENT);
    try {
      localStorage.removeItem(K_CNT_LOCK);
    } catch {
      // ignore
    }
    void syncFromSheet(true);
  };

  const handleLeadsChange = (next: LeadRecord[]) => {
    setLeads(next);
    saveJson(K_REQ, next);
  };

  const parsedMap = useMemo(() => parseMapEmbedInput(siteContent.mapEmbed), [siteContent.mapEmbed]);

  const contentText = (field: keyof SiteContent, fallbackKey: string): string => {
    const val = siteContent[field];
    if (!val || val === DEFAULT_SITE_CONTENT[field]) return String(t[fallbackKey]);
    return val;
  };

  const groupedAllRows: Array<{ type: 'group'; cat: string } | { type: 'item'; item: CatalogItem; idx: number }> = [];
  let lastGroup = '';
  allItems.forEach((item, idx) => {
    if (allCat === 'Все' && item.cat !== lastGroup) {
      groupedAllRows.push({ type: 'group', cat: item.cat });
      lastGroup = item.cat;
    }
    groupedAllRows.push({ type: 'item', item, idx });
  });

  return (
    <>
      {showIntro && (
        <div className="in" id="in">
          <div>
            <img src={LOGO_SRC} alt="" loading="eager" decoding="async" fetchPriority="high" />
            <p>Genpodryad</p>
            <i />
            <span id="pc" ref={introPctRef}>0%</span>
          </div>
        </div>
      )}

      <div className={`cur${curtainGo ? ' go' : ''}`} id="cur" />
      <div className="pg" id="pg" ref={pgRef} />
      <button
        type="button"
        className={`up${scrollUpVisible ? ' on' : ''}`}
        id="up"
        aria-label={lang === 'kz' ? 'Жоғарыға' : 'Наверх'}
        onClick={() => smoothTo(0, 900)}
      />

      <header className={`hd${menuOpen ? ' mo' : ''}`} id="hd">
        <div className="w">
          <a className="lg" href="#home" onClick={() => handleNavClick('#home')}>
            <img src={LOGO_SRC} alt="" decoding="async" />
            Genpodryad
          </a>
          <nav id="nv">
            <a
              href="#kotlovany"
              className={activeNav === 'kotlovany' ? 'on' : ''}
              onClick={() => handleNavClick('#kotlovany')}
            >
              {String(t.nav_earth)}
            </a>
            <a
              href="#materialy"
              className={activeNav === 'materialy' ? 'on' : ''}
              onClick={() => handleNavClick('#materialy')}
            >
              {String(t.nav_inert)}
            </a>
            <a
              href="#vyvoz"
              className={activeNav === 'vyvoz' ? 'on' : ''}
              onClick={() => handleNavClick('#vyvoz')}
            >
              {String(t.nav_waste)}
            </a>
            <a
              href="#dostavka"
              className={activeNav === 'dostavka' ? 'on' : ''}
              onClick={() => handleNavClick('#dostavka')}
            >
              {String(t.nav_delivery)}
            </a>
            <a
              href="#about"
              className={activeNav === 'about' || activeNav === 'contacts' ? 'on' : ''}
              onClick={() => handleNavClick('#about')}
            >
              {String(t.nav_about)}
            </a>
          </nav>
          <div className="hc">
            <div>
              <a href={tel1Href}>{contacts.phone1}</a>
              <br />
              <a href={tel2Href}>{contacts.phone2}</a>
            </div>
            <button
              type="button"
              className="btn g sm"
              onClick={() =>
                openCallModal(
                  String(t.btn_call),
                  lang === 'kz'
                    ? '«Көшіру» немесе «Қоңырау шалу» батырмасын басыңыз'
                    : 'Нажмите «Копировать» или «Позвонить»',
                  null
                )
              }
            >
              {String(t.btn_call)}
            </button>
            <a className="btn wa sm" href={wa1Href} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </div>
          <div className="lng" role="group" aria-label={lang === 'kz' ? 'Тіл' : 'Язык'}>
            <button
              type="button"
              className={lang === 'ru' ? 'on' : ''}
              onClick={() => handleSetLang('ru')}
            >
              Рус
            </button>
            <button
              type="button"
              className={lang === 'kz' ? 'on' : ''}
              onClick={() => handleSetLang('kz')}
            >
              Қаз
            </button>
          </div>
          <button
            type="button"
            className="bg"
            id="bg"
            aria-label={lang === 'kz' ? 'Мәзір' : 'Меню'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <i />
            <i />
            <i />
          </button>
          <div className="mm" id="mm">
            <a href="#kotlovany" onClick={() => handleNavClick('#kotlovany')}>
              {String(t.nav_earth)}
            </a>
            <a href="#materialy" onClick={() => handleNavClick('#materialy')}>
              {String(t.nav_inert)}
            </a>
            <a href="#vyvoz" onClick={() => handleNavClick('#vyvoz')}>
              {String(t.nav_waste)}
            </a>
            <a href="#dostavka" onClick={() => handleNavClick('#dostavka')}>
              {String(t.nav_delivery)}
            </a>
            <a href="#about" onClick={() => handleNavClick('#about')}>
              {String(t.nav_about)}
            </a>
            <div className="lng" role="group" aria-label={lang === 'kz' ? 'Тіл' : 'Язык'}>
              <button
                type="button"
                className={lang === 'ru' ? 'on' : ''}
                onClick={() => handleSetLang('ru')}
              >
                Рус
              </button>
              <button
                type="button"
                className={lang === 'kz' ? 'on' : ''}
                onClick={() => handleSetLang('kz')}
              >
                Қаз
              </button>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* HOME */}
        <div className={`view${view === 'home' ? ' act' : ''}`} id="v-home">
          <div className="hero">
            <div className="w">
              <h1>
                <span>
                  <i>{String(t.h1_1)}</i>
                </span>
                <span>
                  <i>{String(t.h1_2)}</i>
                </span>
                <span>
                  <i>{renderWithEm(String(t.h1_3))}</i>
                </span>
                <span>
                  <i>{String(t.h1_4)}</i>
                </span>
              </h1>
              <p className="lead fi">{String(t.hero_lead)}</p>
              <div className="row fi">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const catEl = document.getElementById('catalog');
                    if (catEl) smoothTo(catEl.getBoundingClientRect().top + window.scrollY - 70);
                  }}
                >
                  {String(t.hero_btn1)}
                </button>
                <a className="btn wa" href={wa1Href} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon />
                  <span>{String(t.hero_btn2)}</span>
                </a>
              </div>
              <div className="hs fi" ref={statsRef}>
                <div>
                  <b data-n="20" data-s="+">
                    0
                  </b>
                  <span>{String(t.st_1)}</span>
                </div>
                <div>
                  <b data-n="24" data-s="/7">
                    0
                  </b>
                  <span>{String(t.st_2)}</span>
                </div>
                <div>
                  <b data-n="2" data-s="ч">
                    0
                  </b>
                  <span>{String(t.st_3)}</span>
                </div>
              </div>
              <button
                type="button"
                className="sd"
                aria-label={lang === 'kz' ? 'Төмен' : 'Вниз'}
                onClick={() => {
                  const svc = document.getElementById('svc');
                  if (svc) smoothTo(svc.getBoundingClientRect().top + window.scrollY - 70);
                }}
              />
              <div className="h-[36px]" />
            </div>
          </div>

          <div className="mq">
            <div className="mt" id="mq">
              <MarqueeTrack items={t.mq1 as string[]} />
            </div>
          </div>
          <div className="mq b">
            <div className="mt r" id="mq2">
              <MarqueeTrack items={t.mq2 as string[]} />
            </div>
          </div>

          <section id="svc">
            <div className="w">
              <p className="eb rv">{String(t.svc_eb)}</p>
              <h2 className="rv">{renderWithEm(String(t.svc_h2))}</h2>
              <div className="mt-[30px]">
                <a className="rw rv" href="#kotlovany">
                  <b>01</b>
                  <div>
                    <h3>{String(t.svc1_t)}</h3>
                    <p>{String(t.svc1_p)}</p>
                  </div>
                  <i />
                </a>
                <a className="rw rv" href="#vyvoz">
                  <b>02</b>
                  <div>
                    <h3>{String(t.svc2_t)}</h3>
                    <p>{String(t.svc2_p)}</p>
                  </div>
                  <i />
                </a>
                <a className="rw rv" href="#materialy">
                  <b>03</b>
                  <div>
                    <h3>{String(t.svc3_t)}</h3>
                    <p>{String(t.svc3_p)}</p>
                  </div>
                  <i />
                </a>
              </div>
            </div>
          </section>

          <section className="off" id="catalog">
            <div className="w">
              <p className="eb rv">{String(t.cat_eb)}</p>
              <h2 className="rv">{renderWithEm(String(t.cat_h2))}</h2>
              <p className="mu rv max-w-[560px]">{String(t.cat_p)}</p>
              <div className="tabs" id="tb-home">
                {CATALOG_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    data-cat={c}
                    className={homeCat === c ? 'on' : ''}
                    onClick={() => setHomeCat(c)}
                  >
                    {CAT_MAP[lang][c] || c}
                  </button>
                ))}
              </div>
              <div className="gr c4" id="cat-home">
                {homeItems.map((m, i) => (
                  <div
                    key={m.id}
                    className="mc"
                    style={{ ['--d' as string]: `${i * 0.06}s` }}
                  >
                    <div className="fr">
                      {m.fr === '—' ? m.name.split(' ')[0] : m.fr.replace(' мм', '')}
                    </div>
                    <h3>{m.name}</h3>
                    <p className="mu m-0 mb-[6px] text-[14px]">
                      {m.fr === '—' ? '\u00A0' : `${lang === 'kz' ? 'фракциясы' : 'фракция'} ${m.fr}`}
                    </p>
                    <p className="pr">
                      {siteContent.hidePrices === '1' ? (
                        <small className="text-[15px] font-bold">
                          {lang === 'kz' ? 'Бағасы сұраныс бойынша' : 'Цена по запросу'}
                        </small>
                      ) : (
                        <>
                          {lang === 'kz' ? '' : 'от '}
                          {formatPrice(m.price)} <small>/ {m.unit}</small>
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        openOrderModal(`${m.name}${m.fr !== '—' ? ` ${m.fr}` : ''}`)
                      }
                    >
                      {String(t.btn_order)}
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-[24px]">
                <a className="btn g" href="#materialy">
                  {String(t.cat_all)}
                </a>
              </p>
            </div>
          </section>

          <section>
            <div className="w">
              <p className="eb rv">{String(t.obj_eb)}</p>
              <h2 className="rv">{renderWithEm(String(t.obj_h2))}</h2>
            </div>
            <div className="w">
              <div className="gs rv mt-[28px]">{renderGallery()}</div>
              <p>
                <a className="btn g" href="#obekty">
                  {String(t.obj_all)}
                </a>
              </p>
            </div>
          </section>

          <PartnersSection
            eyebrow={String(t.partners_eb)}
            heading={renderWithEm(String(t.partners_h2))}
          />

          <section className="k">
            <div className="w">
              <p className="eb rv">{String(t.why_eb)}</p>
              <h2 className="rv">{renderWithEm(String(t.why_h2))}</h2>
              <div className="gr c3 mt-[30px]">
                <div className="cd h sp rv">
                  <div className="big">01</div>
                  <h3>{String(t.adv1_t)}</h3>
                  <p className="mu">{String(t.adv1_p)}</p>
                </div>
                <div className="cd h sp rv" style={{ ['--d' as string]: '.1s' }}>
                  <div className="big">02</div>
                  <h3>{String(t.adv2_t)}</h3>
                  <p className="mu">{String(t.adv2_p)}</p>
                </div>
                <div className="cd h sp rv" style={{ ['--d' as string]: '.2s' }}>
                  <div className="big">03</div>
                  <h3>{String(t.adv3_t)}</h3>
                  <p className="mu">{String(t.adv3_p)}</p>
                </div>
              </div>
              <h3 className="rv mt-[44px] mb-[14px]">{String(t.b2b_h)}</h3>
              <ul className="ck rv">
                <li>{String(t.b2b_1)}</li>
                <li>{String(t.b2b_2)}</li>
                <li>{String(t.b2b_3)}</li>
                <li>{String(t.b2b_4)}</li>
                <li>{String(t.b2b_5)}</li>
              </ul>
            </div>
          </section>

          <section className="off">
            <div className="w">
              <div className="gr c2 gap-[44px]">
                <div>
                  <p className="eb rv">{String(t.lead_eb)}</p>
                  <h2 className="rv">{renderWithEm(String(t.lead_h2))}</h2>
                  <p className="mu rv">{String(t.lead_p)}</p>
                </div>
                <div className="k rv p-[30px_24px] rounded-[6px] border border-[#c9a24b55]">
                  <h2 className="text-[32px]">{String(t.form_h)}</h2>
                  <p className="mu">{String(t.form_p)}</p>
                  <LeadForm
                    lang={lang}
                    wa1={wa1}
                    wa2={wa2}
                    sourceLabel={SRC_NAMES.home}
                    onLeadSubmit={handleLeadSubmit}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* KOTLOVANY */}
        <div className={`view${view === 'kotlovany' ? ' act' : ''}`} id="v-kotlovany">
          <div className="sh">
            <div className="w">
              <p className="eb rv">{String(t.u_eb)}</p>
              <h1 className="rv">{renderWithEm(String(t.kot_h1))}</h1>
              <p className="lead rv">{String(t.kot_lead)}</p>
              <div className="row rv">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    openCallModal(
                      String(t.btn_call),
                      lang === 'kz'
                        ? '«Көшіру» немесе «Қоңырау шалу» батырмасын басыңыз'
                        : 'Нажмите «Копировать» или «Позвонить»',
                      null
                    )
                  }
                >
                  {String(t.btn_call)}
                </button>
                <a className="btn g" href={wa1Href} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
          <section>
            <div className="w">
              <div className="gr c2 gap-[36px]">
                <div className="rv">
                  <h2>{String(t.kot_work_h)}</h2>
                  <ul className="ul">
                    <li>{String(t.kot_work_1)}</li>
                  </ul>
                </div>
                <div className="cd rv sp" style={{ ['--d' as string]: '.1s' }}>
                  <h2>{String(t.kot_price_h)}</h2>
                  <p className="pr">
                    {siteContent.hidePrices === '1' ? (
                      <small className="text-[17px] font-bold">
                        {lang === 'kz' ? 'Бағасы сұраныс бойынша' : 'Цена по запросу'}
                      </small>
                    ) : (
                      <>
                        {siteContent.kotPrice || 'от 700 ₸'}{' '}
                        <small>{String(t.kot_price_sub)}</small>
                      </>
                    )}
                  </p>
                  <p className="mu">{String(t.kot_price_p)}</p>
                  <ul className="ul">
                    <li>{String(t.kot_req_1)}</li>
                    <li>{String(t.kot_req_2)}</li>
                    <li>{String(t.kot_req_3)}</li>
                    <li>{String(t.kot_req_4)}</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>
          <section className="off">
            <div className="w">
              <h2 className="rv">{String(t.how_h)}</h2>
              <ol className="st mt-[30px]">
                <li className="rv">
                  <h3>{String(t.step1_t)}</h3>
                  <p>{String(t.step1_p)}</p>
                </li>
                <li className="rv" style={{ ['--d' as string]: '.1s' }}>
                  <h3>{String(t.step2_t)}</h3>
                  <p>{String(t.step2_p)}</p>
                </li>
                <li className="rv" style={{ ['--d' as string]: '.2s' }}>
                  <h3>{String(t.step3_t)}</h3>
                  <p>{String(t.step3_p)}</p>
                </li>
                <li className="rv" style={{ ['--d' as string]: '.3s' }}>
                  <h3>{String(t.step4_t)}</h3>
                  <p>{String(t.step4_p)}</p>
                </li>
                <li className="rv" style={{ ['--d' as string]: '.4s' }}>
                  <h3>{String(t.step5_t)}</h3>
                  <p>{String(t.step5_p)}</p>
                </li>
              </ol>
            </div>
          </section>
          <section>
            <div className="w">
              <h2 className="rv">{String(t.examples_h)}</h2>
              <div className="gs rv mt-[28px]">{renderGallery()}</div>
            </div>
          </section>
          <section className="off">
            <div className="w">
              <h2 className="rv">{String(t.faq_h)}</h2>
              <FaqList lang={lang} />
            </div>
          </section>
          <section className="pt-0">
            <div className="w">
              <div className="cta k rv">
                <h2>{renderWithEm(String(t.kot_cta_h))}</h2>
                <p className="mu">{String(t.kot_cta_p)}</p>
                <div data-form="Котлован">
                  <LeadForm
                    lang={lang}
                    defaultService="Котлован"
                    wa1={wa1}
                    wa2={wa2}
                    sourceLabel={SRC_NAMES.kotlovany}
                    onLeadSubmit={handleLeadSubmit}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* VYVOZ */}
        <div className={`view${view === 'vyvoz' ? ' act' : ''}`} id="v-vyvoz">
          <div className="sh">
            <div className="w">
              <p className="eb rv">{String(t.u_eb)}</p>
              <h1 className="rv">{renderWithEm(String(t.vyv_h1))}</h1>
              <p className="lead rv">{String(t.vyv_lead)}</p>
              <div className="row rv">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    openCallModal(
                      String(t.btn_call),
                      lang === 'kz'
                        ? '«Көшіру» немесе «Қоңырау шалу» батырмасын басыңыз'
                        : 'Нажмите «Копировать» или «Позвонить»',
                      null
                    )
                  }
                >
                  {String(t.btn_call)}
                </button>
                <a className="btn g" href={wa1Href} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
          <section>
            <div className="w">
              <div className="gr c2">
                <div className="cd h sp rv">
                  <h2>{String(t.vyv_what_h)}</h2>
                  <ul className="ul">
                    <li>{String(t.vyv_what_1)}</li>
                    <li>{String(t.vyv_what_2)}</li>
                  </ul>
                  <h3>{String(t.vyv_not_h)}</h3>
                  <p className="mu">{contentText('wasteExcluded', 'vyv_not_p')}</p>
                </div>
                <div className="cd h sp rv" style={{ ['--d' as string]: '.1s' }}>
                  <h2>{String(t.vyv_price_h)}</h2>
                  <p className="pr">
                    {siteContent.hidePrices === '1' ? (
                      <small className="text-[17px] font-bold">
                        {lang === 'kz' ? 'Бағасы сұраныс бойынша' : 'Цена по запросу'}
                      </small>
                    ) : (
                      <>
                        {siteContent.vyvozPrice || 'от 15 000 ₸'}{' '}
                        <small>{String(t.vyv_price_sub)}</small>
                      </>
                    )}
                  </p>
                  <p className="mu">{contentText('truckCapacity', 'vyv_price_p')}</p>
                </div>
                <div className="cd h sp rv">
                  <h2>{String(t.vyv_where_h)}</h2>
                  <p className="mu">{contentText('wasteDestination', 'vyv_where_p')}</p>
                </div>
                <div className="cd h sp rv" style={{ ['--d' as string]: '.1s' }}>
                  <h2>{String(t.vyv_load_h)}</h2>
                  <p className="mu">{String(t.vyv_load_p)}</p>
                </div>
              </div>
            </div>
          </section>
          <section className="pt-0">
            <div className="w">
              <div className="cta k rv">
                <h2>{renderWithEm(String(t.vyv_cta_h))}</h2>
                <p className="mu">{String(t.vyv_cta_p)}</p>
                <div data-form="Вывоз мусора">
                  <LeadForm
                    lang={lang}
                    defaultService="Вывоз мусора"
                    wa1={wa1}
                    wa2={wa2}
                    sourceLabel={SRC_NAMES.vyvoz}
                    onLeadSubmit={handleLeadSubmit}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* MATERIALY */}
        <div className={`view${view === 'materialy' ? ' act' : ''}`} id="v-materialy">
          <div className="sh">
            <div className="w">
              <p className="eb rv">{String(t.mat_eb)}</p>
              <h1 className="rv">{renderWithEm(String(t.mat_h1))}</h1>
              <p className="lead rv">{String(t.mat_lead)}</p>
            </div>
          </div>
          <section>
            <div className="w">
              <div className="tabs" id="tb-all">
                {CATALOG_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    data-cat={c}
                    className={allCat === c ? 'on' : ''}
                    onClick={() => setAllCat(c)}
                  >
                    {CAT_MAP[lang][c] || c}
                  </button>
                ))}
              </div>
              <div className="tb rv">
                <table>
                  <thead>
                    <tr>
                      <th>{String(t.th_name)}</th>
                      <th>{String(t.th_price)}</th>
                      <th>{String(t.th_unit)}</th>
                      <th>{String(t.th_min)}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody id="cat-all">
                    {groupedAllRows.map((entry, rowIdx) => {
                      if (entry.type === 'group') {
                        return (
                          <tr key={`g-${entry.cat}-${rowIdx}`} className="gh">
                            <td colSpan={5}>{CAT_MAP[lang][entry.cat] || entry.cat}</td>
                          </tr>
                        );
                      }
                      const m = entry.item;
                      const fullName = m.fr && m.fr !== '—' ? `${m.name} ${m.fr}` : m.name;
                      return (
                        <tr
                          key={m.id}
                          style={{ ['--d' as string]: `${entry.idx * 0.05}s` }}
                        >
                          <td className="font-semibold">{fullName}</td>
                          <td className="whitespace-nowrap">
                            <b>
                              {siteContent.hidePrices === '1' ? (
                                lang === 'kz' ? 'Сұраныс бойынша' : 'По запросу'
                              ) : (
                                <>
                                  {lang === 'kz' ? '' : 'от '}
                                  {formatPrice(m.price)}
                                </>
                              )}
                            </b>
                          </td>
                          <td className="whitespace-nowrap">{m.unit}</td>
                          <td className="whitespace-nowrap">
                            {m.min} {m.unit}
                          </td>
                          <td className="whitespace-nowrap">
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => openOrderModal(fullName)}
                            >
                              {String(t.btn_order)}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
          <section className="off" id="dlv">
            <div className="w">
              <h2 className="rv">{String(t.dlv_h)}</h2>
              <div className="gr c4 mt-[24px]">
                <div className="cd h rv">
                  <h3>{String(t.dlv1_t)}</h3>
                  <p className="mu">{contentText('deliveryZone', 'dlv1_p')}</p>
                </div>
                <div className="cd h rv" style={{ ['--d' as string]: '.1s' }}>
                  <h3>{String(t.dlv2_t)}</h3>
                  <p className="mu">{contentText('deliveryPrice', 'dlv2_p')}</p>
                </div>
                <div className="cd h rv" style={{ ['--d' as string]: '.2s' }}>
                  <h3>{String(t.dlv3_t)}</h3>
                  <p className="mu">{contentText('deliveryTerms', 'dlv3_p')}</p>
                </div>
                <div className="cd h rv" style={{ ['--d' as string]: '.3s' }}>
                  <h3>{String(t.dlv4_t)}</h3>
                  <p className="mu">{contentText('paymentMethods', 'dlv4_p')}</p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* OBEKTY */}
        <div className={`view${view === 'obekty' ? ' act' : ''}`} id="v-obekty">
          <div className="sh">
            <div className="w">
              <p className="eb rv">{String(t.gal_eb)}</p>
              <h1 className="rv">{renderWithEm(String(t.gal_h1))}</h1>
              <p className="lead rv">{String(t.gal_lead)}</p>
            </div>
          </div>
          <section>
            <div className="w">
              <div className="gal">{renderGallery()}</div>
            </div>
          </section>
        </div>

        {/* ABOUT */}
        <div className={`view${view === 'about' ? ' act' : ''}`} id="v-about">
          <div className="sh">
            <div className="w">
              <p className="eb rv">{String(t.abt_eb)}</p>
              <h1 className="rv">{renderWithEm(String(t.abt_h1))}</h1>
              <p className="lead rv">{String(t.abt_lead)}</p>
            </div>
          </div>
          <section>
            <div className="w">
              <div className="gr c2">
                <div className="cd h sp rv">
                  <h2>{String(t.req_h)}</h2>
                  <p className="mu">{contacts.requisites}</p>
                </div>
                <div className="cd h sp rv" style={{ ['--d' as string]: '.1s' }} id="ct">
                  <h2>{String(t.ct_h)}</h2>
                  <p>
                    <a href={tel1Href}>{contacts.phone1}</a>
                    <br />
                    <a href={tel2Href}>{contacts.phone2}</a>
                  </p>
                  <p className="mu">
                    {lang === 'kz' ? 'Мекенжай' : 'Адрес'}: {contacts.address}
                    <br />
                    {lang === 'kz' ? 'Кесте' : 'График'}: {contacts.hours}
                  </p>
                  <div className="row">
                    <a
                      className="btn wa"
                      href={wa1Href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp 1
                    </a>
                    <a
                      className="btn wa"
                      href={buildWhatsAppUrl(defaultWaText, wa2)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp 2
                    </a>
                    <a
                      className="btn g"
                      href={igHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Instagram
                    </a>
                  </div>
                </div>
              </div>
              {parsedMap.mode === 'iframe' ? (
                <div className="map-box rv mt-4">
                  <iframe
                    src={parsedMap.url}
                    title={siteContent.mapCaption || String(t.ct_h)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              ) : parsedMap.mode === 'link' ? (
                <div className="map-link-card rv mt-4">
                  <h3>{siteContent.mapCaption || (lang === 'kz' ? 'Картада' : 'Мы на карте')}</h3>
                  <p>{contacts.address}</p>
                  <a
                    className="btn sm"
                    href={parsedMap.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {lang === 'kz' ? 'Картада ашу' : 'Открыть на карте'}
                  </a>
                </div>
              ) : (
                <div className="ph rv mt-4" style={{ aspectRatio: '16/7' }}>
                  <span>{String(t.map_placeholder)}</span>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* ADMIN */}
        <div className={`view${view === 'admin' ? ' act' : ''}`} id="v-admin">
          <div className="sh">
            <div className="w">
              <p className="eb">Для сотрудников</p>
              <h1>Админка</h1>
              <p className="lead">
                Цены, контент, карта, фото объектов, контакты и заявки. Изменения сразу видны на
                сайте.
              </p>
            </div>
          </div>
          <section>
            <div className="w" id="adm">
              <AdminPanel
                catalog={sortedCatalog}
                objects={objects}
                contacts={contacts}
                siteContent={siteContent}
                leads={leads}
                syncStatus={syncStatus}
                settingsFoundInSheet={settingsFoundInSheet}
                onCatalogChange={handleCatalogChange}
                onSyncFromSheet={() => syncFromSheet(true)}
                onResetCatalog={handleResetCatalog}
                onObjectsChange={handleObjectsChange}
                onResetObjects={() => handleObjectsChange(DEFAULT_OBJECTS)}
                onContactsSave={handleContactsSave}
                onSiteContentSave={handleSiteContentSave}
                onSiteContentReset={handleSiteContentReset}
                onLeadsChange={handleLeadsChange}
                onToast={showToast}
                webhookConfiguredOnServer={webhookConfiguredOnServer}
              />
            </div>
          </section>
        </div>
      </main>

      <div className={`tst${toastOn ? ' on' : ''}`} id="tst">
        {toastMsg}
      </div>

      <footer>
        <div className="w">
          <div className="gr c3">
            <div>
              <a className="lg" href="#home" onClick={() => handleNavClick('#home')}>
                <img src={LOGO_SRC} alt="" decoding="async" />
                Genpodryad
              </a>
              <p className="mt-[14px] opacity-70">{String(t.ft_desc)}</p>
            </div>
            <div>
              <p>
                <a href={tel1Href}>{contacts.phone1}</a>
              </p>
              <p>
                <a href={tel2Href}>{contacts.phone2}</a>
              </p>
            </div>
            <div>
              <p>
                {lang === 'kz' ? 'Кесте' : 'График'}: {contacts.hours}
              </p>
              <p className="opacity-70">
                {lang === 'kz' ? 'Мекенжай' : 'Адрес'}: {contacts.address}
              </p>
              <p>
                <a href={igHref} target="_blank" rel="noopener noreferrer">
                  Instagram
                </a>
              </p>
            </div>
          </div>
        </div>
      </footer>

      <div className="bar">
        <button
          type="button"
          className="btn"
          onClick={() =>
            openCallModal(
              String(t.btn_call),
              lang === 'kz'
                ? '«Көшіру» немесе «Қоңырау шалу» батырмасын басыңыз'
                : 'Нажмите «Копировать» или «Позвонить»',
              null
            )
          }
        >
          {String(t.btn_call)}
        </button>
        <a className="btn wa" href={wa1Href} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>
      </div>

      {/* Lead Modal */}
      <div
        className={`md${leadModalOpen ? ' open' : ''}`}
        id="md"
        role="dialog"
        aria-modal="true"
        onClick={(e) => {
          if (e.target === e.currentTarget) setLeadModalOpen(false);
        }}
      >
        <div className="mb">
          <h2 className="text-[30px]">{String(t.modal_lead_h)}</h2>
          <LeadForm
            lang={lang}
            preselectedService={leadModalService}
            wa1={wa1}
            wa2={wa2}
            sourceLabel="Окно заявки"
            onLeadSubmit={handleLeadSubmit}
          />
          <p className="mt-[14px] mb-0">
            <button
              type="button"
              className="btn g w-full"
              id="cl"
              onClick={() => {
                setLeadModalOpen(false);
                setLeadModalService('');
              }}
            >
              {String(t.btn_close)}
            </button>
          </p>
        </div>
      </div>

      {/* Call / Order Modal */}
      <div
        className={`md${callModal.open ? ' open' : ''}`}
        id="cm"
        role="dialog"
        aria-modal="true"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setCallModal((prev) => ({ ...prev, open: false }));
          }
        }}
      >
        <div className="mb">
          <h2 id="cmt" className="text-[26px] m-0 mb-[6px]">
            {callModal.title}
          </h2>
          <p className="mu m-0 mb-[8px]" id="cms">
            {callModal.sub}
          </p>
          <div id="cmn">
            {callNumbers.map((n) => (
              <div key={n.href} className="ph2">
                <span className="num">{n.label}</span>
                <button
                  type="button"
                  className="btn g sm"
                  onClick={() => void copyPhone(n.href.replace('tel:', ''))}
                >
                  {copiedPhone === n.href.replace('tel:', '')
                    ? String(t.btn_copied)
                    : copiedPhone === 'fail'
                      ? lang === 'kz'
                        ? 'Нөмірді белгілеңіз'
                        : 'Выделите номер'
                      : String(t.btn_copy)}
                </button>
                <a className="btn sm" href={n.href}>
                  {String(t.btn_call)}
                </a>
              </div>
            ))}
          </div>
          {callModal.waText && (
            <div className="wa2-row">
              <a
                className="btn wa"
                id="cmw"
                target="_blank"
                rel="noopener noreferrer"
                href={buildWhatsAppUrl(callModal.waText, wa1)}
              >
                WhatsApp: {contacts.phone1}
              </a>
              <a
                className="btn wa"
                id="cmw2"
                target="_blank"
                rel="noopener noreferrer"
                href={buildWhatsAppUrl(callModal.waText, wa2)}
              >
                WhatsApp: {contacts.phone2}
              </a>
            </div>
          )}
          <p className="mt-3 mb-0">
            <button
              type="button"
              className="btn g w-full"
              id="cmc"
              onClick={() => setCallModal((prev) => ({ ...prev, open: false }))}
            >
              {String(t.btn_close)}
            </button>
          </p>
        </div>
      </div>
    </>
  );
}
