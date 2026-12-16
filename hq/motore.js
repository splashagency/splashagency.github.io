/* Splash HQ · motore degli agenti locali (gratis, girano nel browser)
   Esploratore (catene, doppioni) · Qualificatore · Verificatore · Architetto · Economista · Attuatore
   Usa playbook.json: moduli, ricette di settore, costi verificati con fonte. */
(function () {
  'use strict';
  const SP = (window.SP = window.SP || {});
  let PB = null;
  SP.carica = async function () {
    if (PB) return PB;
    try { const r = await fetch('playbook.json', { cache: 'no-cache' }); PB = await r.json(); } catch (e) { PB = { moduli: {}, ricette: {}, catene: [], fonti: {}, principi: [] }; }
    return PB;
  };
  SP.pb = () => PB;
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ---------- ESPLORATORE: catene e doppioni ---------- */
  SP.isCatena = function (l) {
    if (!PB) return false;
    if (l.brand || l.catena === true) return true;
    if (!l.fatturatoFascia && /(\bS\.\s?p\.\s?A\.?|\bSpA\b|\bS\.P\.A\.?|\bs\.p\.a\.)(\s|$|,)/.test(l.nome || '')) return true;
    const n = ' ' + norm(l.nome).replace(/[^a-z0-9&' ]+/g, ' ') + ' ';
    const nn = n.trim();
    return (PB.catene || []).some((c) => { const k = norm(c); return nn === k || (k.length > 2 && n.includes(' ' + k + ' ')); });
  };
  SP.chiaveDoppione = function (l) {
    const via = norm(l.indirizzo).replace(/[^a-z0-9]+/g, ' ').trim();
    const radice = norm(l.nome).replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/)[0] || '';
    return via && /\d/.test(via) && radice.length > 2 ? radice + '|' + via : '';
  };
  SP.doppioni = function (leads) {
    const g = {};
    leads.forEach((l) => { const k = SP.chiaveDoppione(l); if (k) (g[k] = g[k] || []).push(l); });
    return Object.values(g).filter((a) => a.length > 1);
  };

  /* ---------- Ricetta di settore ---------- */
  const MAPPA = [
    [/b&b|bed|ricettiv|affittacamer|guest|hotel|albergo|ostello|casa vacanz|appartamenti per vacanze|agriturism/, 'ricettivo'],
    [/ristor|trattor|osteri|pizz|bar\b|caff|pub|gelat|piadin|kebab|sushi|ristorazione/, 'ristorazione'],
    [/parrucch|barbier|estet|beauty|unghie|nail|tatuag|massagg|profumeria|cosmetic/, 'bellezza'],
    // P1 audit funzionale: le aziende B2B prima delle officine auto («meccanica di precisione» non è un'officina)
    [/carpenteria metallica|lavorazioni meccaniche|meccanica di precisione|metalmeccan|stampagg|tornitur|fresatur|manifattur|industri|plastic|ceramich|automazion/, 'produzione'],
    [/trasport|spedizion|logistic|autotrasport|corrier|traslochi|magazzin/, 'logistica'],
    [/impiant|termoidraul|termotecnic|idraulic|elettricist|edil|costruzion|serrament|infiss|ristrutturaz/, 'impianti_edilizia'],
    [/ingrosso|grossist|distribuzion/, 'ingrosso'],
    [/software|informatic|web agency|agenzia web|grafica|comunicazione|marketing/, 'it_media'],
    [/pulizie|vigilanza|servizi ambientali|smaltimento|sanificaz/, 'servizi_imprese'],
    [/officin|carrozz|gommist|elettrauto|meccanic|car repair|tyres/, 'officine'],
    [/librer|libri|books/, 'librerie_negozi'],
    [/forno|panific|pasticc|gastronom|alimentar|macell|frutta|pescher|sfogl|pasta fresca/, 'gastronomia'],
    [/immobil|estate/, 'immobiliare'],
    [/autoscuol|driving/, 'autoscuole'],
    [/palestr|fitness|sportiv|yoga|pilates|danza|dance/, 'sport'],
    [/commercialist|legal|avvocat|notai|consulen|architett|ingegner|tecnico|assicuraz|fiscale|studio/, 'professionisti'],
    [/artigian|falegnam|idraul|elettricist|edil|infiss|arredo|craft/, 'artigiani'],
    [/negozi|abbigliam|calzatur|ferrament|regal|fior|gioiell|ottic|telefon|biciclett|animali|enotec/, 'librerie_negozi']
  ];
  SP.ricettaKey = function (l) {
    if (l.ricetta && PB && PB.ricette[l.ricetta]) return l.ricetta;
    const s = norm((l.settore || '') + ' ' + (l.nome || ''));
    for (const [re, k] of MAPPA) if (re.test(s)) return k;
    return 'librerie_negozi';
  };
  SP.ricetta = (l) => (PB && PB.ricette[SP.ricettaKey(l)]) || null;

  /* ---------- TARGET: aziende sì, bar e negozi no ---------- */
  const ATECO_OK = /^(1[0-9]|2[0-9]|3[0-9]|4[1-3]|45|46|49|5[0-3]|5[89]|6[0-3]|69|7[0-9]|8[0-2]|95)/;
  const ATECO_LOC = /^(47|55|56\.10\.(11|12|20)|86\.2|93\.13|96\.0[24]|68\.31|85\.5[35])/;
  const ATECO_NO = /^(47\.(11|19|26|30|62|78\.4|9)|56\.10\.30|56\.[23])/;
  const NO_TXT = /\b(caff|gelat|cremeri|yogurt|tabacch|edicola|kebab|piadin|fast food|chiosc|sala giochi|slot|scommess|supermerc|ipermerc|discount|centro commerciale|parrocchi|partito|comune di|ausl|poliambulatorio ausl|carabinieri|polizia|scuola statale|istituto comprensivo|asilo nido comunale)/i;
  const LOC_TXT = /(ristor|trattor|osteri|pizz|pasticc|panific|forno|gastronom|alimentar|macelle|pescher|frutta|enotec|abbigliam|calzatur|boutique|profumer|cosmetic|parrucch|barbier|estet|unghie|tatuag|farmaci|sanitaria|ottic|gioiell|giocattol|librer|cartoler|telefonia|animali|fior|ferrament|arredo|mobili|negozio|palestr|fitness|yoga|pilates|dentist|odontoiatr|medic|fisioterap|veterinar|hotel|b&b|bed and|affittacamer|agriturism|immobil|autoscuol|agenzia viaggi|lavanderi|calzolai|sartori)/i;
  /* P0 — riconoscere un bar dal NOME per parole intere, non per sottostringa:
   * «Bar Sport», «Snack-bar», «Pub» → bar · «Barbiere», «Barber Shop», «Barberia» → barbiere ·
   * «Barbaro Costruzioni», «Cobar», «Barò» → nessuno dei due. Testato in tests/p0-regressioni.test.js */
  const BARBIERE = /^(barbiere|barbieri|barberia|barbieria|barber|barbers|barbershop)$/;
  const BAR = /^(bar|pub|snackbar|winebar|lounge)$/;
  SP.classificaBar = function (testo) {
    const t = norm(testo).split(/[^a-z0-9]+/).filter(Boolean);
    const barbiere = t.some((w) => BARBIERE.test(w));
    const bar = t.some((w) => BAR.test(w));
    return barbiere && bar ? 'misto' : barbiere ? 'barbiere' : bar ? 'bar' : null;
  };
  SP.target = function (l) {
    if (SP.isCatena(l)) return { tipo: 'escluso', perche: 'catena o grande gruppo' };
    if (/^(25-50|50-100|100-500|>500)/.test(l.fatturatoFascia || '')) return { tipo: 'escluso', perche: 'azienda troppo grande' };
    if (l.ateco) {
      if (/^70\.10/.test(l.ateco)) return { tipo: 'escluso', perche: 'holding' };
      if (ATECO_NO.test(l.ateco)) return { tipo: 'escluso', perche: 'bar, gelateria, tabacchi o simili' };
      if (ATECO_LOC.test(l.ateco)) return { tipo: 'locale' };
      return ATECO_OK.test(l.ateco) ? { tipo: 'azienda' } : { tipo: 'escluso', perche: 'settore fuori target (ATECO ' + l.ateco + ')' };
    }
    const s = norm((l.settore || '') + ' ' + (l.nome || ''));
    if ((NO_TXT.test(s) || SP.classificaBar(s) === 'bar') && !/ristor|trattor|pizzer|hotel/.test(s)) return { tipo: 'escluso', perche: 'bar, gelateria, tabacchi, edicola, ente o simili' };
    if (LOC_TXT.test(s)) return { tipo: 'locale' };
    if (/officin|carrozz|gommist|elettrauto|studio|ingegner|architett|commercialist|avvocat|consulen|azienda|industri|impiant|idraul|elettricist|edil|infiss|serrament|falegnam|carpent|metal|meccanic|tipograf|trasport|logistic|spedizion|magazzin|ingross|engineering|informatic|software|artigian|ufficio|s\.?r\.?l/.test(s)) return { tipo: 'azienda' };
    return { tipo: 'locale' };
  };
  const FATT = { '0-1 milioni': 1, '1-2 milioni': 2, '2-5 milioni': 3, '5-10 milioni': 4, '10-25 milioni': 5 };

  /* ---------- QUALIFICATORE: punteggio spiegato ---------- */
  SP.qualifica = function (l) {
    const perche = [];
    let p = 40;
    if (l.ateco) {
      const t = SP.target(l); if (t.tipo === 'escluso') return { punteggio: 5, perche: ['Fuori target: ' + t.perche + '.'], escludi: true };
      if (t.tipo === 'locale') {
        const fl = FATT[l.fatturatoFascia] || 0, a = l.ateco;
        p = 48 + (fl === 1 ? 10 : fl === 2 || fl === 3 ? 14 : fl >= 4 ? 4 : 6);
        perche.push(fl ? 'Fatturato ' + l.fatturatoFascia + '.' : 'Fatturato non disponibile: spesso ditta individuale o società piccola.');
        const vl = /^86/.test(a) ? 20 : /^(56|55|96|68)/.test(a) ? 18 : /^(93|85)/.test(a) ? 16 : /^47\.8/.test(a) ? 12 : 10;
        p += vl; perche.push('Attività locale «' + (((PB && PB.ricette[SP.ricettaKey(l)]) || {}).nome || '') + '»: ' + (vl >= 18 ? 'prenotazioni, recensioni e messaggi automatici fanno la differenza.' : 'margine con vetrina online, recensioni e clienti che tornano.'));
        if (l.email) { p += 4; perche.push('Mail trovata.'); }
        return { punteggio: Math.max(1, Math.min(95, p)), perche, escludi: false };
      }
      const a2 = +l.ateco.slice(0, 2), f = FATT[l.fatturatoFascia] || 0;
      p = 45;
      if (f === 3) p += 3;
      if (f === 2 || f === 3) { p += 22; perche.push('Fatturato ' + l.fatturatoFascia + ': piccola azienda che può investire.'); }
      else if (f === 4) { p += 18; perche.push('Fatturato ' + l.fatturatoFascia + ': azienda strutturata, decide il titolare.'); }
      else if (f === 1) { p += 8; perche.push('Fatturato sotto il milione: micro impresa, budget più basso.'); }
      else if (f === 5) { p += 2; perche.push('Fatturato 10-25 milioni: media impresa, spesso ha già un fornitore.'); }
      else perche.push('Fatturato non disponibile: spesso società nuova o molto piccola.');
      const vs = a2 === 25 || a2 === 28 ? 24 : (a2 >= 22 && a2 <= 30) || a2 === 33 ? 21 : (a2 >= 10 && a2 <= 32) ? 16 : (a2 >= 41 && a2 <= 43) ? 18 : (a2 >= 49 && a2 <= 53) ? 18 : a2 === 46 ? 12 : (a2 >= 69 && a2 <= 75) ? 10 : (a2 >= 58 && a2 <= 63) ? 2 : 12;
      p += vs; perche.push('Settore «' + ((PB && PB.ricette[SP.ricettaKey(l)]) || {}).nome + '»: ' + (vs >= 18 ? 'bisogni forti (clienti nuovi, preventivi, personale).' : vs >= 10 ? 'buon margine.' : 'priorità bassa: spesso lo fanno in casa.'));
      if (l.email) { p += 4; perche.push('Mail trovata.'); }
      return { punteggio: Math.max(1, Math.min(98, p)), perche, escludi: false };
    }
    if (SP.isCatena(l)) return { punteggio: 5, perche: ['Catena o grande gruppo: le decisioni le prende la sede centrale.'], escludi: true };
    { const tg = SP.target(l); if (tg.tipo === 'escluso') return { punteggio: 5, perche: ['Fuori target: ' + tg.perche + '.'], escludi: true }; }
    if (/partito|comune di|parrocchi|ausl|poliambulatorio ausl|scuola statale|carabinieri|polizia/i.test(l.nome || '')) return { punteggio: 5, perche: ['Ente pubblico, politico o religioso: non è un cliente Splash.'], escludi: true };
    if (!l.sito) { p += 14; perche.push('Nessun sito su OpenStreetMap (va controllato su Google: spesso c\'è).'); } else { p += 6; perche.push('Ha un sito: da controllare se lavora davvero.'); }
    if (l.email) { p += 12; perche.push('Mail pubblica: contatto facile.'); } else perche.push('Nessuna mail pubblica: contatto di persona o telefono.');
    if (!l.orari) { p += 4; perche.push('Orari non indicati.'); }
    if (!l.facebook && !l.instagram) { p += 4; perche.push('Nessun social collegato.'); }
    const rk = SP.ricettaKey(l);
    const val = { ricettivo: 10, ristorazione: 8, bellezza: 10, officine: 8, gastronomia: 8, immobiliare: 9, autoscuole: 8, sport: 8, professionisti: 6, artigiani: 6, librerie_negozi: 5 }[rk] || 5;
    p += val; perche.push('Settore «' + ((PB && PB.ricette[rk] || {}).nome || rk) + '»: ' + (val >= 9 ? 'sistemi completi molto richiesti.' : 'buon margine con i moduli base.'));
    return { punteggio: Math.max(1, Math.min(98, p)), perche, escludi: false };
  };

  /* ---------- Numeri di telefono (E.164) ---------- */
  SP.tel = function (raw) {
    let s = String(raw || '').replace(/whats\s?app|tel\.?|telefono|cell\.?|:/gi, '').trim();
    let d = s.replace(/[^\d+]/g, '');
    if (d.startsWith('00')) d = '+' + d.slice(2);
    if (!d.startsWith('+')) d = (d.startsWith('39') && d.length >= 11 && /^39[03]/.test(d) ? '+' : '+39') + d;
    if (!d.startsWith('+39')) return { e164: d, vista: d, tipo: 'estero', ok: d.length > 6, nota: '' };
    const n = d.slice(3);
    const tipo = n[0] === '3' ? 'cellulare' : n[0] === '0' ? 'fisso' : n[0] === '8' ? 'numero verde' : 'altro';
    let ok = true, nota = '';
    if (tipo === 'cellulare') { ok = n.length === 10 || n.length === 9; if (n.length === 9) nota = 'Cellulare a 9 cifre: esistono ancora, ma vanno verificati con una chiamata.'; }
    else if (tipo === 'fisso') ok = n.length >= 6 && n.length <= 11;
    else if (tipo === 'numero verde') ok = n.length >= 6 && n.length <= 10;
    if (!ok) nota = 'Lunghezza insolita per un ' + tipo + ' italiano: da verificare.';
    const vista = '+39 ' + (tipo === 'cellulare' ? n.replace(/^(\d{3})(\d{3})(\d{3,4})$/, '$1 $2 $3') : ((k) => n.slice(0, k) + ' ' + n.slice(k).replace(/(\d{3})(?=\d{3,})/g, '$1 '))(/^0[26]/.test(n) ? 2 : /^0\d[0159]/.test(n) ? 3 : 4));
    return { e164: '+39' + n, vista, tipo, ok, nota, cifre: n.length };
  };
  const RE_TEL = /(?:\+|00)?\s?(?:39[\s.-]?)?(?:3\d{2}|0\d{1,3})[\s.\-/]?\d{2,4}[\s.\-/]?\d{2,5}(?:[\s.\-/]?\d{1,4})?/g;
  SP.telefoniIn = (t) => (String(t || '').match(RE_TEL) || []).map((x) => x.trim()).filter((x) => x.replace(/\D/g, '').length >= 8);

  /* ---------- VERIFICATORE ---------- */
  const PERSONALI = /@(alice|libero|virgilio|tiscali|hotmail|outlook|live|yahoo|gmail|icloud|me|email|tin|fastwebnet|inwind|iol)\./i;
  const VIETATE = [
    [/siamo (dei |due )?(ragazzi|studenti|giovani)/i, 'Non presentarci come ragazzi o studenti.'],
    [/garantit|garantiamo|100\s?%|primi su google|risultati sicuri|senza rischi/i, 'Promessa di risultato: non possiamo garantirla.'],
    [/€|\beuro\b|\d+[.,]?\d*\s?eur\b/i, 'Prezzo nella mail: i prezzi si danno solo dopo la risposta.'],
    [/!!|\?\?/, 'Punteggiatura eccessiva: tono poco professionale.']
  ];
  const ACCUSE_TEL = /(numero|telefono|cellulare|whatsapp)[^.\n]{0,80}(sbagliat|errat|non funzion|non (vi )?raggiung|non esist|inesistent|una cifra in meno|cifra in meno)|((sbagliat|errat)[^.\n]{0,40}(numero|telefono))/i;
  SP.verifica = function (l, mail) {
    const out = [];
    const add = (livello, area, testo, come) => out.push({ livello, area, testo, come: come || '' });
    const ogg = (mail && mail.oggetto) != null ? mail.oggetto : (l.mailOggetto || '');
    const corpo = (mail && mail.corpo) != null ? mail.corpo : (l.mailCorpo || '');
    const tutto = ogg + '\n' + corpo;
    const ver = l.verifiche || {};
    // 1 · catene ed enti
    { const tg = SP.target(l); if (tg.tipo === 'escluso') add('blocca', 'Cliente', 'Fuori target: ' + tg.perche + '.', 'Scarta la scheda o togli il dubbio nelle note.'); }
    if (l.stato === 'inviato') add('blocca', 'Invio', 'A questa attività abbiamo già scritto' + (l.inviatoIl ? ' il ' + new Date(l.inviatoIl).toLocaleDateString('it-IT') : '') + '.', 'Usa il follow-up programmato, non una seconda prima mail.');
    // 1b · controllo con il browser (scheda Google e sito vero)
    if (ver.bloccato) add('blocca', 'Fatti', ver.bloccato, 'La scheda va rifatta: rimettila in coda.');
    if (!ver.google) add('blocca', 'Browser', 'Nessuno ha ancora aperto la loro scheda Google e il loro sito: è il primo posto dove guarda il titolare.', 'Lo fa l\'Agente Browser (scrivi a Claude «lavora la coda»), oppure controllala tu e premi «Ho controllato Google e il sito».');
    else if (ver.google.sito && !ver.sitoAperto) add('avviso', 'Browser', 'Su Google risulta un sito (' + ver.google.sito + '): va aperto prima di scrivere che manca o che non funziona.', '');
    // 2 · destinatario
    if (!l.email) add('avviso', 'Destinatario', 'Nessuna mail pubblica: il canale giusto è di persona o al telefono.', '');
    else {
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(l.email)) add('blocca', 'Destinatario', 'Indirizzo mail non valido: ' + l.email, 'Correggilo prima di inviare.');
      if (PERSONALI.test(l.email)) add(ver.email === 'fonte' ? 'ok' : 'avviso', 'Destinatario', 'Indirizzo personale (' + l.email.split('@')[1] + '): va bene solo se è quello pubblicato per l\'attività.', ver.email === 'fonte' ? 'Verificato: è quello pubblicato.' : 'Controlla che compaia in una fonte pubblica dell\'attività.');
    }
    // 3 · frasi vietate e prezzi
    VIETATE.forEach(([re, msg]) => { if (re.test(tutto)) add('blocca', 'Testo', msg, 'Togli la frase dalla mail.'); });
    // 4 · numeri di telefono nella mail e nel dossier
    const nums = SP.telefoniIn(tutto);
    if (ACCUSE_TEL.test(tutto) && ver.telefono !== 'chiamato') add('blocca', 'Fatti', 'La mail dice che un loro numero è sbagliato o non funziona, ma non l\'abbiamo verificato chiamando.', 'Togli l\'affermazione oppure chiama il numero e segna «verificato chiamando».');
    if (nums.length) {
      const viste = [...new Set(nums.map((x) => x.replace(/\s+/g, ' ')))];
      const fmt = new Set(viste.map((x) => (/^(\+|00)/.test(x) ? 'P' : 'N') + (/[\s.\-/]/.test(x) ? 'S' : 'C')));
      if (viste.length > 1 && fmt.size > 1) add('blocca', 'Fatti', 'Nella mail ci sono numeri scritti in formati diversi (' + viste.join(' · ') + '): sembra un nostro errore.', 'Scrivi tutti i numeri nello stesso formato, per esempio ' + SP.tel(viste[0]).vista + '.');
      else add('avviso', 'Fatti', 'La mail contiene numeri di telefono: meglio non citarli nella prima mail.', '');
    }
    // 5 · telefono della scheda
    String(l.telefono || '').split(/[;,/|]|\s+(?:o|e|oppure)\s+/).map((x) => x.trim()).filter((x) => x.replace(/\D/g, '').length >= 6).forEach((x) => { const t = SP.tel(x); if (!t.ok || t.nota) add('avviso', 'Dati', 'Telefono in scheda: ' + t.vista + '. ' + (t.nota || ''), 'Verificalo prima di usarlo.'); });
    // 6 · prove del dossier
    const dd = l.dossierDati || {};
    (dd.prove || []).forEach((p) => {
      if (p.verificato === false) add('blocca', 'Dossier', 'Punto non verificato nel dossier: «' + p.titolo + '».', 'Verificalo o toglilo dal dossier.');
      else if (p.livello === 'alta' && !p.prova && !p.fonte) add('avviso', 'Dossier', 'Priorità alta senza prova né fonte: «' + p.titolo + '».', 'Aggiungi la prova (citazione, dato, link).');
      if (ACCUSE_TEL.test((p.titolo || '') + ' ' + (p.testo || '')) && ver.telefono !== 'chiamato') add('blocca', 'Dossier', 'Il dossier dice che un numero è sbagliato senza averlo verificato: «' + p.titolo + '».', 'Riformula come «da verificare insieme» o chiama prima.');
    });
    (dd.numeri || []).forEach((n) => { if (ACCUSE_TEL.test(n.t || '') && ver.telefono !== 'chiamato') add('blocca', 'Dossier', 'Numero in evidenza non verificato: «' + n.v + ' ' + n.t + '».', 'Sostituiscilo con un dato verificato.'); });
    // 7 · fonti
    if (!(l.fonti || []).length) add('avviso', 'Fonti', 'La scheda non ha fonti.', 'Ogni fatto deve avere una fonte.');
    // 8 · lunghezze e forma
    if (ogg.length > 78) add('avviso', 'Testo', 'Oggetto lungo (' + ogg.length + ' caratteri): su telefono si taglia.', 'Stai sotto i 70 caratteri.');
    if (l.email && !ogg.trim()) add('blocca', 'Testo', 'Manca l\'oggetto.', '');
    if (corpo.length > 1600) add('avviso', 'Testo', 'Mail lunga (' + corpo.length + ' caratteri).', 'Il dettaglio va nel dossier, la mail deve stare in 20 secondi di lettura.');
    const par = corpo.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
    par.forEach((x, i) => { if (i && /^[a-zà-ù]/.test(x) && /[.!?]$/.test(par[i - 1])) add('avviso', 'Testo', 'Il paragrafo «' + x.slice(0, 30) + '…» inizia con la minuscola dopo un punto.', 'Metti la maiuscola.'); });
    if (l.dossier && !l.dossier.pdf) add('avviso', 'Dossier', 'Il dossier non ha il PDF da allegare.', '');
    // 9 · esito
    const blocchi = out.filter((x) => x.livello === 'blocca').length;
    return { voci: out, blocchi, avvisi: out.filter((x) => x.livello === 'avviso').length, ok: !blocchi };
  };

  /* ---------- ARCHITETTO: il sistema completo ---------- */
  const FASI = ['Farsi trovare', 'Convincere', 'Convertire', 'Organizzare', 'Far tornare', 'Proteggere', 'Misurare', 'Consegna'];
  SP.sistema = function (l) {
    if (l.sistema && (l.sistema.fasi || []).length) return l.sistema;
    const r = SP.ricetta(l); if (!r || !PB) return null;
    const ids = [...r.base, ...r.cuore, ...r.extra, 'M18'];
    const per = {};
    ids.forEach((id) => { const m = PB.moduli[id]; if (!m) return; (per[m.fase] = per[m.fase] || []).push({ id, nome: m.nome, cosa: m.cosa }); });
    return { obiettivo: r.obiettivo, problema: r.problemaTipico, fasi: FASI.filter((f) => per[f]).map((f) => ({ fase: f, moduli: per[f] })), generato: true };
  };

  /* ---------- ECONOMISTA: tre pacchetti e sostenibilità ---------- */
  const arr = (n) => (n <= 0 ? 0 : n < 200 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50 - 10);
  SP.pacchetti = function (l) {
    if (l.offerta && (l.offerta.pacchetti || []).length) return SP.conti(l, l.offerta);
    const r = SP.ricetta(l); if (!r || !PB) return null;
    const mk = (nome, ids, perChi) => {
      let u = 0, m = 0; const mod = [];
      ids.forEach((id) => { const x = PB.moduli[id]; if (!x) return; u += (x.splash.min + x.splash.max) / 2; if (x.ricorrente) m += x.ricorrente.min; mod.push(id); });
      const tg = (l.economia || {}).taglia || ({ 1: 'micro', 2: 'piccola', 3: 'piccola', 4: 'media', 5: 'media' }[FATT[l.fatturatoFascia]]) || 'piccola';
      const f = { micro: 0.6, piccola: 0.8, media: 1 }[tg] || 0.8;
      return { nome, perChi, moduli: mod, avvio: arr(u * f), mese: arr(m * f), strumenti: [] };
    };
    const off = { pacchetti: [mk('Essenziale', r.base, 'Sistemare subito quello che fa perdere clienti'), mk('Consigliato', [...r.base, ...r.cuore], 'Il sistema che lavora da solo'), mk('Completo', [...r.base, ...r.cuore, ...r.extra], 'Tutto, con crescita mese per mese')], consigliato: 1, generato: true };
    if (r.strumentoPrenotazioni) off.pacchetti[2].strumenti.push({ nome: r.strumentoPrenotazioni.nome, costo: r.strumentoPrenotazioni.costoCliente, fonte: r.strumentoPrenotazioni.fonte });
    return SP.conti(l, off);
  };
  SP.conti = function (l, off) {
    off = JSON.parse(JSON.stringify(off));
    const eco = l.economia || {};
    const fatt = +eco.fatturatoStimato || ({ 1: 500000, 2: 1500000, 3: 3500000, 4: 7500000, 5: 15000000 }[FATT[l.fatturatoFascia]] || 0);
    const unit = +eco.valoreUnita || 0;
    off.pacchetti.forEach((p) => {
      const strMese = (p.strumenti || []).reduce((s, x) => s + (+x.mese || 0), 0);
      p.primoAnno = (+p.avvio || 0) + 12 * ((+p.mese || 0) + strMese) + (+p.annuo || 0);
      p.quota = fatt ? p.primoAnno / fatt : null;
      p.semaforo = p.quota == null ? 'grigio' : p.quota <= 0.05 ? 'verde' : p.quota <= 0.09 ? 'giallo' : 'rosso';
      p.rientro = unit ? Math.ceil(p.primoAnno / unit) : null;
    });
    off.fatturato = fatt; off.unita = eco.unita || ''; off.valoreUnita = unit;
    return off;
  };

  /* ---------- ATTUATORE: piano di attuazione e checklist ---------- */
  SP.attuazione = function (l, pacchetto) {
    if (l.attuazione && (l.attuazione.settimane || []).length) return l.attuazione;
    if (!PB) return null;
    const p = pacchetto || (SP.pacchetti(l) || { pacchetti: [] }).pacchetti[1];
    if (!p) return null;
    const dal = [], check = [];
    p.moduli.forEach((id) => { const m = PB.moduli[id]; if (!m) return; (m.dalCliente || []).forEach((x) => { if (!dal.includes(x)) dal.push(x); }); check.push({ modulo: m.nome, fatto: false }); });
    const fasiOrd = ['Farsi trovare', 'Proteggere', 'Convincere', 'Convertire', 'Organizzare', 'Far tornare', 'Misurare', 'Consegna'];
    const mods = p.moduli.map((id) => ({ id, ...PB.moduli[id] })).filter((m) => m.nome).sort((a, b) => fasiOrd.indexOf(a.fase) - fasiOrd.indexOf(b.fase));
    const sett = [{ quando: 'Giorno 0', titolo: 'Incontro di avvio (20 minuti)', azioni: ['Confermiamo insieme i dati giusti', 'Raccogliamo accessi e materiali', 'Fissiamo la data di consegna'] }];
    const per = Math.max(1, Math.ceil(mods.length / 3));
    for (let i = 0; i < mods.length; i += per) sett.push({ quando: 'Settimana ' + (sett.length), titolo: mods.slice(i, i + per).map((m) => m.nome).join(' · '), azioni: mods.slice(i, i + per).map((m) => m.cosa) });
    sett.push({ quando: 'Consegna', titolo: 'Formazione e manuale', azioni: ['45 minuti con voi sugli strumenti', 'Manuale di una pagina per ogni strumento', '30 giorni di assistenza inclusi'] });
    return { settimane: sett, dalCliente: dal, checklist: check, generato: true };
  };
})();
