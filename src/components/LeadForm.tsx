import { useRef, useState, type FormEvent } from 'react';
import { FORM_SERVICE_OPTIONS, RU_KZ_TEXT, type Lang } from '../lib/i18n';
import { buildWhatsAppUrl, sanitizeTextField } from '../utils/sheets';

interface LeadFormProps {
  lang: Lang;
  defaultService?: string;
  preselectedService?: string;
  wa1: string;
  wa2: string;
  sourceLabel: string;
  onLeadSubmit: (lead: {
    name: string;
    phone: string;
    service: string;
    details: string;
    source: string;
  }) => Promise<{ forwarded: boolean }>;
}

const PLACEHOLDERS: Record<string, string> = {
  Котлован: 'Объём, тип грунта, адрес, дата начала',
  'Вывоз мусора': 'Тип мусора, объём, адрес, дата',
};

const PLACEHOLDERS_KZ: Record<string, string> = {
  Котлован: 'Көлемі, топырақ түрі, мекенжай, басталу күні',
  'Вывоз мусора': 'Қоқыс түрі, көлемі, мекенжай, күні',
};

export function LeadForm({
  lang,
  defaultService = '',
  preselectedService = '',
  wa1,
  wa2,
  sourceLabel,
  onLeadSubmit,
}: LeadFormProps) {
  const t = RU_KZ_TEXT[lang];
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState(
    preselectedService || defaultService || FORM_SERVICE_OPTIONS[0]
  );
  const [details, setDetails] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [waLinks, setWaLinks] = useState<{ primary: string; secondary: string } | null>(null);
  const [errorText, setErrorText] = useState('');
  const [forwardedMsg, setForwardedMsg] = useState('');
  const lastSubRef = useRef(0);

  const selectedService = preselectedService || service;
  const options = [...FORM_SERVICE_OPTIONS] as string[];
  if (selectedService && !options.includes(selectedService)) {
    options.push(selectedService);
  }

  const placeholder =
    lang === 'kz'
      ? PLACEHOLDERS_KZ[defaultService] || 'Көлемі, мекенжай, күні'
      : PLACEHOLDERS[defaultService] || 'Объём, адрес, дата';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (honeypot) return;

    if (Date.now() - lastSubRef.current < 10_000) {
      setErrorText(
        lang === 'kz'
          ? 'Қайта жіберу алдында бірнеше секунд күтіңіз.'
          : 'Подождите несколько секунд перед повторной отправкой.'
      );
      return;
    }

    const cleanName = sanitizeTextField(name, 60);
    const cleanPhone = sanitizeTextField(phone, 20);
    const cleanService = sanitizeTextField(selectedService, 80);
    const cleanDetails = sanitizeTextField(details, 500);

    if (!cleanName || !cleanPhone) {
      setErrorText(lang === 'kz' ? 'Атыңызды және телефонды енгізіңіз.' : 'Укажите имя и телефон.');
      return;
    }

    lastSubRef.current = Date.now();
    setErrorText('');
    setForwardedMsg('');

    const msg = `Заявка с сайта\nИмя: ${cleanName}\nТелефон: ${cleanPhone}\nУслуга: ${cleanService}\nДетали: ${cleanDetails || '—'}`;
    setWaLinks({
      primary: buildWhatsAppUrl(msg, wa1),
      secondary: buildWhatsAppUrl(msg, wa2),
    });

    const result = await onLeadSubmit({
      name: cleanName,
      phone: cleanPhone,
      service: cleanService,
      details: cleanDetails,
      source: sourceLabel,
    });

    if (result.forwarded) {
      setForwardedMsg(
        lang === 'kz'
          ? 'Өтінім Google Кестесіне де жіберілді.'
          : 'Заявка также отправлена в Google Таблицу.'
      );
    }
  }

  return (
    <form className="fm" data-f onSubmit={handleSubmit}>
      <label>
        {String(t.f_name)}
        <input
          name="n"
          required
          maxLength={60}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        {String(t.f_phone)}
        <input
          name="p"
          type="tel"
          required
          maxLength={20}
          pattern="[0-9+\(\)\s\-]{6,20}"
          title={lang === 'kz' ? 'Телефон нөмірі' : 'Номер телефона'}
          autoComplete="tel"
          placeholder="+7"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <label>
        {String(t.f_service)}
        <select
          name="s"
          value={selectedService}
          onChange={(e) => setService(e.target.value)}
        >
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </label>
      <label>
        {String(t.f_details)}
        <textarea
          name="d"
          rows={3}
          maxLength={500}
          placeholder={placeholder}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
      </label>
      <input
        name="w"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="sr-only"
      />
      <button className="btn" type="submit">
        {String(t.f_submit)}
      </button>
      {errorText && (
        <p className="ok" role="alert">
          {errorText}
        </p>
      )}
      {waLinks && (
        <p className="ok" role="status">
          {String(t.f_ok_prefix)}{' '}
          <a target="_blank" rel="noopener noreferrer" href={waLinks.primary}>
            {String(t.f_ok_link)}
          </a>
          . {String(t.f_ok_wa2)}{' '}
          <a target="_blank" rel="noopener noreferrer" href={waLinks.secondary}>
            WhatsApp 2
          </a>
          {forwardedMsg ? ` · ${forwardedMsg}` : ''}
        </p>
      )}
    </form>
  );
}
