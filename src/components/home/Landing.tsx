import React, { useEffect, useRef, useState } from 'react';
import { WHATSAPP_URL, SCAN_VIDEO_URL, FAQS_CONTENT } from '../../constants';
import './landing.css';

type Lang = 'en' | 'sq';
type Pair = [string, string];
const TABLET_PRICE = 4.5;

const T = {
  sq: {
    promo: 'Skanimi 3D është falas.', promoLink: 'Rezervo terminin',
    nav: [['Maskerinat', '#maskerinat'], ['Si funksionon', '#si'], ['Pse Linea', '#pse'], ['Çmimi', '#cmimi'], ['Shop', '#shop'], ['Pyetje', '#pyetje']] as Pair[],
    login: 'Hyr në portal', menu: 'Menyja',
    place: 'Aligner transparentë në Pejë, Kosovë', h1a: 'Drejtoji dhëmbët,', h1b: 'pa u vërejt.',
    sub: 'Maskerina transparente, të planifikuara në 3D vetëm për dhëmbët e tu. Pa tela dhe pa metal.',
    book: 'Rezervo skanimin falas', fit: 'A më përshtatet?',
    winter: 'Vjen në Kosovë për festa?', summer: 'Vjen në Kosovë për pushime?', abroad: 'Jeton jashtë Kosovës?', abroadLink: 'Skanohu sa je këtu, vazhdo prej shtëpisë',
    offer: 'Trajtimi me Linea Aligners', price: 'Çmimin e merr me shkrim, pas skanimit falas.', b0: 'interes', b1: 'me këste',
    incl: 'Çka përfshihet',
    included: ['Skanimi 3D falas në klinikë, pa masë gipsi', 'Plani 3D, që e sheh para se të vendosësh', 'Maskerinat e tua, të prodhuara në Pejë', 'Retainer-at pas trajtimit', 'Ndjekja në portal dhe në WhatsApp'],
    start: 'Merr ofertën në WhatsApp', offerNote: 'Shumica e rasteve përfundojnë për 4–9 muaj.',
    factsA: 'Nga Peja,', factsB: 'me dentist pranë.',
    facts: [['Që nga 1999', 'Medident, klinika jonë partnere'], ['Bërë në Pejë', 'Planifikim, printim dhe polirim në laboratorin tonë'], ['Çdo plan', 'kontrollohet nga dentisti'], ['Çdo 10 ditë', 'një set i ri maskerinash']] as Pair[],
    howA: 'Tre hapa.', howB: 'Asnjë tel.',
    how: [['Skanimi 3D falas', 'Disa minuta në karrige. Dhëmbët i skanojmë me skaner digjital.'], ['Plani yt në 3D', 'Të dërgojmë linkun dhe e sheh lëvizjen e çdo dhëmbi, deri te buzëqeshja përfundimtare.'], ['Fillon trajtimi', 'I merr maskerinat dhe i ndërron çdo 10 ditë. Ne të ndjekim gjatë gjithë kohës.']] as Pair[],
    howAlt: ['Modele dhëmbësh të printuara në 3D në laboratorin Linea', 'Plani 3D i trajtimit në telefon', 'Kutia e maskerinave Linea në çantë'],
    cmpA: 'Linea', cmpB: 'apo tela?', cmpLead: 'Dallimet që i vëren çdo ditë.', us: 'Linea', them: 'Tela',
    rows: [['Pamja', 'Pothuajse të padukshme', 'Metali shihet'], ['Ushqimi', 'I heq dhe ha çka të duash', 'Ushqimet e forta dhe ngjitëse shmangen'], ['Pastrimi', 'I heq dhe i lan dhëmbët normalisht', 'Pastrohet rreth çdo teli'], ['Mbajtja', '20–22 orë në ditë, varet nga ti', 'Të ngjitura gjatë gjithë kohës'], ['Rezultati', 'E sheh planin 3D para fillimit', 'Zakonisht pa pamje 3D paraprake']],
    cmpNote: 'Për disa raste të komplikuara telat mbeten zgjedhja më e mirë. Pas skanimit ta themi sinqerisht.',
    checkA: 'A janë maskerinat', checkB: 'për ty?', check: 'Dërgo 3 foto të dhëmbëve nga telefoni. Një dentist i Linea-s të përgjigjet brenda 24 orëve.', checkBtn: 'Dërgo fotot',
    film: 'Precizion që shihet', filmLead: 'Çdo set prodhohet sipas planit tënd digjital.', play: 'Shiko videon',
    shopA: 'Kujdesu për', shopB: 'buzëqeshjen.',
    tab: 'Linea Retainer Cleaner', tabD: '30 tableta shkumuese për maskerina dhe retainer. Një tabletë në ujë, 15 minuta.', order: 'Porosit', qty: 'Sasia',
    mg: 'Mbrojtëse sportive', mgD: 'Dizajnoje vetë: ngjyrat, numrin, emrin ose logon tënde.', mgBtn: 'Dizajno tënden',
    shopNote: 'Porositë konfirmohen në WhatsApp.',
    endA: 'Gati për buzëqeshjen tënde?', end: 'Një mesazh mjafton. Të themi sinqerisht nëse maskerinat janë për ty.',
    faqA: 'Pyetjet', faqB: 'më të shpeshta.', faqLead: 'Nuk e gjete përgjigjen? Na shkruaj në WhatsApp.',
    cols: [['Linea', [['Si funksionon', '#si'], ['Pse Linea', '#pse'], ['Çmimi', '#cmimi'], ['Shop', '#shop']]], ['Pacientët', [['Portali', '/portal/'], ['A më përshtatet?', '/assessment/'], ['Pyetje', '#pyetje']]], ['Jashtë Kosovës', [['Për diasporën', '/diaspora/'], ['Deutschland', '/de/'], ['Schweiz', '/ch/'], ['English', '/en/']]]] as [string, Pair[]][],
    caseAlt: 'Kutia Linea dhe një maskerinë transparente', boxAlt: 'Kutia e trajtimit Linea Aligners',
    baA: 'Para', baB: 'dhe pas.', before: 'Para', after: 'Pas', baAlt: ['Dhëmbët para trajtimit', 'Dhëmbët pas trajtimit'],
    baNote: 'Rast i Linea-s, në bashkëpunim me Medident. Maskerinat u kombinuan me trajtim tjetër dentar. Rezultati ndryshon nga rasti në rast.',
    whereA: 'Ku ka', whereB: 'Linea?', cities: ['Pejë', 'Prishtinë', 'Gjilan'], where: 'Na shkruaj nga cili qytet je dhe të drejtojmë te klinika më e afërt.', whereBtn: 'Gjej klinikën', clinicBtn: 'Je klinikë? Bëhu partner', clinicMsg: 'Përshëndetje! Jam nga një klinikë dentare dhe dua të di për partneritetin me Linea.',
    tp: 'Linea Toothpaste', tpD: 'Pasta e dhëmbëve Linea, për përdorim të përditshëm. 75 ml.', soon: 'Së shpejti',
    contact: 'Kontakti', rights: 'Të gjitha të drejtat e rezervuara.', clinic: 'Në partneritet me Medident Dental Clinic',
  },
  en: {
    promo: 'Your 3D scan is free.', promoLink: 'Book a visit',
    nav: [['Aligners', '#maskerinat'], ['How it works', '#si'], ['Why Linea', '#pse'], ['Pricing', '#cmimi'], ['Shop', '#shop'], ['FAQ', '#pyetje']] as Pair[],
    login: 'Patient login', menu: 'Menu',
    place: 'Clear aligners in Pejë, Kosovo', h1a: 'Straighten your teeth,', h1b: 'unnoticed.',
    sub: 'Clear aligners, planned in 3D for your teeth only. No wires and no metal.',
    book: 'Book your free scan', fit: 'Is it right for me?',
    winter: 'In Kosovo for the holidays?', summer: 'In Kosovo this summer?', abroad: 'Living outside Kosovo?', abroadLink: 'Get scanned here, continue from home',
    offer: 'Linea aligner treatment', price: 'You get your price in writing, after the free scan.', b0: 'interest', b1: 'installments',
    incl: 'What’s included',
    included: ['Free 3D scan at the clinic, no messy moulds', 'A 3D plan you see before you decide', 'Your aligners, made in Pejë', 'Retainers after treatment', 'Follow-up in the portal and on WhatsApp'],
    start: 'Get a quote on WhatsApp', offerNote: 'Most cases finish in 4–9 months.',
    factsA: 'Made in Pejë,', factsB: 'with a dentist beside you.',
    facts: [['Since 1999', 'Medident, our partner clinic'], ['Made in Pejë', 'Planned, printed and polished in our own lab'], ['Every plan', 'is checked by a dentist'], ['Every 10 days', 'a new set of aligners']] as Pair[],
    howA: 'Three steps.', howB: 'Zero wires.',
    how: [['Free 3D scan', 'A few minutes in the chair. We scan your teeth digitally.'], ['Your plan in 3D', 'We send you a link and you see every tooth move, right up to the final smile.'], ['Treatment starts', 'You get your aligners and change them every 10 days. We follow you all the way.']] as Pair[],
    howAlt: ['3D-printed dental models in the Linea lab', 'A 3D treatment plan on a phone', 'A Linea aligner case in a bag'],
    cmpA: 'Linea', cmpB: 'or braces?', cmpLead: 'The differences you notice every day.', us: 'Linea', them: 'Braces',
    rows: [['Look', 'Nearly invisible', 'Metal is visible'], ['Eating', 'Take them out, eat anything', 'Hard and sticky foods are off the menu'], ['Cleaning', 'Take them out, brush as normal', 'Brushing around every wire'], ['Wear', '20–22 hours a day, it’s up to you', 'Fixed on all the time'], ['Result', 'You see the 3D plan before you start', 'Usually no 3D preview']],
    cmpNote: 'For some complex cases braces are still the better choice. After the scan we tell you honestly.',
    checkA: 'Are aligners', checkB: 'right for you?', check: 'Send 3 photos of your teeth from your phone. A Linea dentist replies within 24 hours.', checkBtn: 'Send your photos',
    film: 'Precision you can see', filmLead: 'Every set is made from your own digital plan.', play: 'Watch the film',
    shopA: 'Look after', shopB: 'your smile.',
    tab: 'Linea Retainer Cleaner', tabD: '30 effervescent tablets for aligners and retainers. One tablet in water, 15 minutes.', order: 'Order', qty: 'Quantity',
    mg: 'Sports mouthguard', mgD: 'Design it yourself: colours, number, name or your own logo.', mgBtn: 'Design yours',
    shopNote: 'Orders are confirmed on WhatsApp.',
    endA: 'Ready for your smile?', end: 'One message is enough. We’ll tell you honestly if aligners are right for you.',
    faqA: 'Frequently asked', faqB: 'questions.', faqLead: 'Can’t find your answer? Message us on WhatsApp.',
    cols: [['Linea', [['How it works', '#si'], ['Why Linea', '#pse'], ['Pricing', '#cmimi'], ['Shop', '#shop']]], ['Patients', [['Portal', '/portal/'], ['Is it right for me?', '/assessment/?lang=en'], ['FAQ', '#pyetje']]], ['Outside Kosovo', [['Albanian diaspora', '/diaspora/'], ['Deutschland', '/de/'], ['Schweiz', '/ch/'], ['English', '/en/']]]] as [string, Pair[]][],
    caseAlt: 'A Linea case and a clear aligner', boxAlt: 'The Linea Aligners treatment box',
    baA: 'Before', baB: 'and after.', before: 'Before', after: 'After', baAlt: ['Teeth before treatment', 'Teeth after treatment'],
    baNote: 'A Linea case, together with Medident. Aligners were combined with other dental treatment. Results vary from case to case.',
    whereA: 'Where to find', whereB: 'Linea.', cities: ['Pejë', 'Prishtinë', 'Gjilan'], where: 'Tell us which city you’re in and we’ll point you to the nearest clinic.', whereBtn: 'Find a clinic', clinicBtn: 'Are you a clinic? Partner with us', clinicMsg: 'Hi! I’m from a dental clinic and would like to know about partnering with Linea.',
    tp: 'Linea Toothpaste', tpD: 'Linea toothpaste for daily oral care. 75 ml.', soon: 'Coming soon',
    contact: 'Contact', rights: 'All rights reserved.', clinic: 'In partnership with Medident Dental Clinic',
  },
};

const Wa: React.FC<{ className: string; children: React.ReactNode; text?: string; label?: string }> = ({ className, children, text, label }) => (
  <a className={className} href={WHATSAPP_URL + (text ? '?text=' + encodeURIComponent(text) : '')} target="_blank" rel="noopener noreferrer" aria-label={label}>{children}</a>
);

/* Muted background film: only loads near the viewport, never for reduced motion or data saver. */
const LabLoop: React.FC = () => {
  const ref = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator as any).connection?.saveData) { setStill(true); return; }
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { rootMargin: '150px' });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  const poster = '/images/posters/lab-loop.jpg';
  if (still) return <img src={poster} alt="" loading="lazy" />;
  return <video ref={ref} src={window.innerWidth < 700 ? '/videos/laboratory/lab-loop-540.mp4' : '/videos/laboratory/lab-loop-960.mp4'} poster={poster} muted loop playsInline preload="none" aria-hidden="true" />;
};

const Header: React.FC<{ lang: Lang; setLang: (l: Lang) => void; isAdmin?: boolean; onAdmin?: () => void }> = ({ lang, setLang, isAdmin, onAdmin }) => {
  const t = T[lang];
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  const other: Lang = lang === 'sq' ? 'en' : 'sq';
  return (
    <header className="head">
      <div className="wrap bar">
        <button className="burger" aria-label={t.menu} aria-expanded={open} aria-controls="lx-menu" onClick={() => setOpen(!open)}><i /></button>
        <a className="logo" href="#top" aria-label="Linea Aligners"><img src="/linea-logo.svg" alt="" width="57" height="36" /></a>
        <nav aria-label={t.menu}>{t.nav.map(([l, h]) => <a key={h} href={h}>{l}</a>)}</nav>
        <div className="right">
          {isAdmin && <button className="desk" onClick={onAdmin}>Admin</button>}
          <button className="lang" onClick={() => setLang(other)} aria-label={other === 'en' ? 'Switch to English' : 'Kalo në shqip'}>{other.toUpperCase()}</button>
          <a className="desk" href="/portal/">{t.login}</a>
          <Wa className="btn dark desk">{t.book}</Wa>
        </div>
      </div>
      {open && (
        <div className="menu" id="lx-menu">
          {t.nav.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)}>{l}</a>)}
          <a href={t.cols[1][1][1][1]}>{t.fit}</a>
          <a href="/portal/">{t.login}</a>
          {isAdmin && <button onClick={onAdmin}>Admin</button>}
        </div>
      )}
    </header>
  );
};

const Tablets: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = T[lang];
  const [n, setN] = useState(1);
  const total = (n * TABLET_PRICE).toFixed(2);
  const msg = lang === 'sq'
    ? `Përshëndetje! Dua të porosis Linea Retainer Cleaner.\nSasia: ${n} kuti\nTotali: €${total}\nEmri:\nAdresa:`
    : `Hi! I'd like to order Linea Retainer Cleaner.\nQuantity: ${n}\nTotal: €${total}\nName:\nAddress:`;
  return (
    <article className="item">
      <img src="/images/tablets-woman.webp" alt={t.tab} loading="lazy" />
      <div className="in">
        <h3>{t.tab}</h3><p>{t.tabD}</p>
        <div className="buy">
          <span className="eur">€{total}</span>
          <div className="qty" role="group" aria-label={t.qty}>
            <button aria-label={t.qty + ' −1'} onClick={() => setN(Math.max(1, n - 1))}>−</button>
            <output>{n}</output>
            <button aria-label={t.qty + ' +1'} onClick={() => setN(Math.min(50, n + 1))}>+</button>
          </div>
          <Wa className="btn dark" text={msg}>{t.order}</Wa>
        </div>
      </div>
    </article>
  );
};

export const Landing: React.FC<{ lang: Lang; setLang: (l: Lang) => void; isAdmin?: boolean; onAdmin?: () => void; onPlayVideo: () => void }> = ({ lang, setLang, isAdmin, onAdmin, onPlayVideo }) => {
  const t = T[lang];
  // The hero already has its own WhatsApp button, so the floating one waits until you scroll.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 400);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const fit = '/assessment/' + (lang === 'en' ? '?lang=en' : '');
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  // Seasonal line for the diaspora: winter holidays, summer, otherwise neutral.
  const season = (m === 11 && d >= 10) || (m === 0 && d <= 10) ? t.winter : m === 6 || m === 7 ? t.summer : t.abroad;
  const faqs = FAQS_CONTENT[lang];
  return (
    <div className="lx" id="top">
      <Wa className="promo">{t.promo} <span>{t.promoLink}</span></Wa>
      <Header lang={lang} setLang={setLang} isAdmin={isAdmin} onAdmin={onAdmin} />
      <main id="main-content">
        <section className="hero">
          <img src="/images/hero-aligner.webp" alt="" width="1092" height="1440" {...({ fetchpriority: 'high' } as any)} />
          <div className="wrap">
            <p className="place">{t.place}</p>
            <h1>{t.h1a}<br />{t.h1b}</h1>
            <p className="sub">{t.sub}</p>
            <div className="btns"><Wa className="btn white">{t.book}</Wa><a className="btn line" href={fit}>{t.fit}</a></div>
          </div>
        </section>
        <div className="abroad"><div className="wrap"><span>{season}</span><a href={lang === 'en' ? '/en/' : '/diaspora/'}>{t.abroadLink}</a></div></div>

        <section className="sec" id="maskerinat"><div className="wrap" id="cmimi" style={{ scrollMarginTop: 110 }}>
          <div className="offer">
            <div className="pic"><img src="/images/linea-case.webp" alt={t.caseAlt} width="900" height="750" /><div className="badge"><b>0%</b>{t.b0}<br />{t.b1}</div></div>
            <div className="txt">
              <h2>{t.offer}</h2>
              <p className="price">{t.price}</p>
              <h3>{t.incl}</h3>
              <ul className="ticks">{t.included.map(x => <li key={x}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" /></svg><span>{x}</span></li>)}</ul>
              <div className="btns"><Wa className="btn dark">{t.start}</Wa></div>
              <p className="note">{t.offerNote}</p>
            </div>
          </div>
          <div style={{ marginTop: 88 }}>
            <h2 className="center">{t.factsA} <em>{t.factsB}</em></h2>
            <img className="office" src="/images/linea-office.webp" alt={lang === 'sq' ? 'Laboratori Linea në Pejë, me printerët 3D' : 'The Linea lab in Pejë, with the 3D printers'} loading="lazy" />
            <ul className="facts">{t.facts.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ul>
          </div>
        </div></section>

        <section className="sec how" id="si"><div className="wrap">
          <h2>{t.howA} <em>{t.howB}</em></h2>
          <ol className="steps">{t.how.map(([a, b], i) => (
            <li key={a}><img src={['/images/lab-print.webp', '/images/plan-phone.webp', '/images/case-bag.webp'][i]} alt={t.howAlt[i]} loading="lazy" /><h3>{i + 1}. {a}</h3><p>{b}</p></li>
          ))}</ol>
        </div></section>

        <section className="sec" id="pse"><div className="wrap">
          <div className="center"><h2>{t.cmpA} <em>{t.cmpB}</em></h2><p className="lead">{t.cmpLead}</p></div>
          <table>
            <caption>{t.cmpA} {t.cmpB}</caption>
            <thead><tr><td /><th scope="col" className="us">{t.us}</th><th scope="col">{t.them}</th></tr></thead>
            <tbody>{t.rows.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td className="us">{a}</td><td>{b}</td></tr>)}</tbody>
          </table>
          <p className="note center" style={{ marginTop: 28 }}>{t.cmpNote}</p>
        </div></section>

        <section className="sec" id="rezultate" style={{ paddingTop: 0 }}><div className="wrap">
          <h2 className="center">{t.baA} <em>{t.baB}</em></h2>
          <div className="ba">
            <figure><img src="/images/rasti1-para.webp" alt={t.baAlt[0]} loading="lazy" /><figcaption>{t.before}</figcaption></figure>
            <figure><img src="/images/rasti1-pas.webp" alt={t.baAlt[1]} loading="lazy" /><figcaption>{t.after}</figcaption></figure>
          </div>
          <p className="note center">{t.baNote}</p>
        </div></section>

        <section className="sec how"><div className="wrap split">
          <img src="/images/linea-box.webp" alt={t.boxAlt} loading="lazy" />
          <div><h2>{t.checkA} <em>{t.checkB}</em></h2><p className="lead">{t.check}</p><div className="btns"><a className="btn dark" href={fit}>{t.checkBtn}</a></div></div>
        </div></section>

        <section className="film" id="lab">
          <LabLoop />
          <div className="wrap"><h2>{t.film}</h2><p className="lead" style={{ marginInline: 'auto' }}>{t.filmLead}</p>
            {SCAN_VIDEO_URL && <button className="play" onClick={onPlayVideo} aria-label={t.play}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg></button>}
          </div>
        </section>

        <section className="sec" id="shop"><div className="wrap">
          <h2>{t.shopA} <em>{t.shopB}</em></h2>
          <div className="shop">
            <Tablets lang={lang} />
            <article className="item">
              <img src="/images/mouthguard.webp" alt={t.mg} loading="lazy" />
              <div className="in"><h3>{t.mg}</h3><p>{t.mgD}</p><div className="buy"><a className="btn dark" href="/mouthguard/">{t.mgBtn}</a></div></div>
            </article>
            <article className="item">
              <img src="/images/toothpaste.webp" alt={t.tp} loading="lazy" />
              <div className="in"><h3>{t.tp}</h3><p>{t.tpD}</p><div className="buy"><b className="soon">{t.soon}</b></div></div>
            </article>
          </div>
          <p className="note">{t.shopNote}</p>
        </div></section>

        <section className="sec where" id="ku"><div className="wrap">
          <h2>{t.whereA} <em>{t.whereB}</em></h2>
          <ul>{t.cities.map(c => <li key={c}>{c}</li>)}</ul>
          <p className="lead">{t.where}</p>
          <div className="btns"><Wa className="btn dark">{t.whereBtn}</Wa><Wa className="btn line" text={t.clinicMsg}>{t.clinicBtn}</Wa></div>
        </div></section>

        <section className="sec end"><div className="wrap center">
          <h2>{t.endA}</h2><p className="lead">{t.end}</p>
          <div className="btns"><Wa className="btn white">{t.book}</Wa><a className="btn line" href={fit}>{t.fit}</a></div>
        </div></section>

        <section className="sec" id="pyetje"><div className="wrap faq">
          <div><h2>{t.faqA} <em>{t.faqB}</em></h2><p className="lead">{t.faqLead}</p></div>
          <div>{faqs.map((f, i) => <details key={f.question} open={i === 0}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div>
        </div></section>
      </main>

      <footer id="footer"><div className="wrap">
        <div className="fgrid">
          {t.cols.map(([h, links]) => <div key={h}><h3>{h}</h3><ul>{links.map(([l, href]) => <li key={l}><a href={href}>{l}</a></li>)}</ul></div>)}
          <div><h3>{t.contact}</h3><ul>
            <li><a href="tel:+38349772307">+383 49 772 307</a></li>
            <li><a href="https://maps.google.com/?q=Medident+Dental+Clinic+Peja" target="_blank" rel="noopener noreferrer">Rr. Bajram Kelmendi, Pejë</a></li>
            <li><a href="https://www.instagram.com/lineaaligners" target="_blank" rel="noopener noreferrer">Instagram</a></li>
            <li><a href="https://www.facebook.com/lineaaligners" target="_blank" rel="noopener noreferrer">Facebook</a></li>
          </ul></div>
        </div>
        <div className="fend"><img src="/linea-logo.svg" alt="Linea Aligners" width="69" height="44" /><span>{t.clinic}</span><span>© {now.getFullYear()} Linea Aligners. {t.rights}</span></div>
      </div></footer>
      <Wa className={scrolled ? 'wa' : 'wa off'} label="WhatsApp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 20.5l1.3-4.6A8.6 8.6 0 1 1 8.2 19z" /><path d="M8.6 8.2c-.5 3.6 3.6 7.700 7.200 7.200l.6-1.900-2.100-1.100-1 1c-1.200-.5-2.200-1.500-2.700-2.700l1-1-1.100-2.100z" fill="currentColor" stroke="none" /></svg></Wa>
    </div>
  );
};
