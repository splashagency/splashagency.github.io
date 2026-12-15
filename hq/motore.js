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

  /* ---------- IL FILO: ogni cosa che Splash dice poggia su una prova ----------
     prove(a)     fatti noti con certezza: ver = misurato o controllato da voi, ded = indizio, conf = da confermare
     caso(a)      il quadro unico da cui escono punteggio, aggancio, servizi, incongruenze e prossimo passo
     scrivi(a)    testo della mail; ogni frase ricorda la prova su cui si regge
     controllo()  verifica il testo contro i fatti di OGGI; ripara() rifà solo le frasi che non reggono più
     Tutto locale e deterministico: nessuna chiamata di rete, nessun costo. */
  const PESO_CERT = { ver: 1, ded: 0.65, conf: 0.35 };
  const GIORNO = 864e5, VITA = { sito: 60, web: 45 };   // dopo quanti giorni un'indagine va considerata vecchia
  const SOLO_SOC = /facebook\.com|instagram\.com|fb\.com|linktr\.ee|wa\.me|business\.site|tiktok\.com/i;
  const GENERICA = /@(gmail|libero|virgilio|alice|hotmail|outlook|yahoo|tiscali|tin|live|icloud)\./i;
  const B2B = /^(produzione|ingrosso|logistica|it_media|servizi_imprese)$/;
  const PRENOTA = /^(ristorazione|bellezza|ricettivo|sport|autoscuole|officine|professionisti)$/;
  const VAL_RIC = { ricettivo: 12, bellezza: 11, officine: 10, sport: 11, ristorazione: 10, gastronomia: 9, professionisti: 8, immobiliare: 12, autoscuole: 11, produzione: 13, impianti_edilizia: 10, artigiani: 9, ingrosso: 9, logistica: 9, servizi_imprese: 9, librerie_negozi: 6, it_media: 5 };
  SP.GANCIO = { ristorazione: 'il menu digitale e le prenotazioni senza telefonate durante il servizio', ricettivo: 'più prenotazioni dirette, senza le commissioni dei portali', bellezza: 'le prenotazioni online e i richiami automatici dei clienti', officine: 'le prenotazioni dei tagliandi e i promemoria della revisione', librerie_negozi: 'la vetrina online e gli ordini con ritiro in negozio', professionisti: 'un\'area clienti per documenti e appuntamenti', sport: 'le prove gratuite prenotate online', gastronomia: 'gli ordini delle feste raccolti online con ritiro a orario', immobiliare: 'una valutazione online che porta richieste di vendita', autoscuole: 'iscrizioni online e promemoria agli allievi', artigiani: 'richieste di preventivo complete e un portfolio dei lavori', produzione: 'richieste di preventivo con il disegno allegato', impianti_edilizia: 'richieste di sopralluogo complete e il portfolio dei lavori', ingrosso: 'un catalogo online per i rivenditori', logistica: 'richieste di quotazione complete', it_media: 'casi studio che chiudono contratti', servizi_imprese: 'richieste di sopralluogo dalle aziende della zona' };
  const IDEA = { sito: 'un sito vostro, semplice e veloce', restyling: 'una versione nuova del vostro sito, veloce e comoda da telefono', prenota: 'le prenotazioni online, così il telefono squilla meno', recensioni: 'un modo semplice per raccogliere le recensioni dei clienti contenti', google: 'la scheda Google seguita da noi, risposte comprese', mail: 'le mail con il nome della vostra attività' };
  /* nomi che dicono da soli il mestiere: [nome, categoria giusta, ricetta, categorie già compatibili] */
  const MESTIERI = [
    [/studio legale|\bavv\b|avvocat/, 'Studio legale', 'professionisti', /legal|avvocat/], [/\bnotai/, 'Notaio', 'professionisti', /notai/],
    [/commercialist|elaborazione dati|consulen\w* (fiscal|del lavoro)/, 'Commercialista', 'professionisti', /commercial|contab|fiscal|lavoro|consulen/],
    [/assicuraz/, 'Agenzia assicurativa', 'professionisti', /assicur/], [/immobiliar/, 'Agenzia immobiliare', 'immobiliare', /immobil/],
    [/lavasecco|lavanderi|tintoria/, 'Lavanderia', 'artigiani', /lava|tintor/], [/parrucch|acconciat|barbier|centro estetic|estetista/, 'Parrucchiere / estetica', 'bellezza', /parrucch|barb|estet|bellez|salone|acconc/],
    [/pizzeri|trattori|osteri|\bristorant/, 'Ristorante', 'ristorazione', /ristor|pizz|tratt|oster/], [/autofficin|carrozzer|gommist|elettrauto/, 'Officina auto', 'officine', /offic|carroz|gomm|auto/],
    [/idraulic|elettricist|termoidraul/, 'Impianti', 'impianti_edilizia', /idraul|elettr|impiant|termo/], [/geometr|architett|ingegner/, 'Studio tecnico', 'professionisti', /tecnic|geometr|archit|ingegn/],
    [/dentist|odontoiatr/, 'Dentista', 'professionisti', /dent|odont|medic/]
  ];
  const COLLEGHI = /web ?marketing|web agency|siti (web|internet)|digital marketing|marketing digital|social media|agenzia (pubblicit|di comunicazione)|studio grafico|grafica pubblicitaria|\bseo\b|web design|grafica e|graphic/;
  const pieno = (x) => !!(x && typeof x === 'object' ? Object.keys(x).length : x);
  const eta = (iso) => { const t = Date.parse(iso || ''); return isNaN(t) ? 9999 : (Date.now() - t) / GIORNO; };
  const cifre8 = (t) => String(t || '').replace(/\D/g, '').slice(-8);
  const haSito = (a) => !!(a.sito && !SOLO_SOC.test(a.sito));
  const haSocial = (a) => !!(a.facebook || a.instagram || (a.socials || []).length || /(Facebook|Instagram): http/i.test(a.note || '') || pieno(((a.verifiche || {}).indagine || {}).social) || (a.sito && SOLO_SOC.test(a.sito)));
  const affidab = (a) => { if (a.conf) return +a.conf; const m = /affidabilità (\d+)%/.exec(a.note || ''); return m ? m[1] / 100 : 0.6; };
  const webDi = (d) => (d && d.web && !d.web.assente && !d.web.errore && d.web.trovata !== false && (d.web.sintesi || (d.web.recensioni || []).length) ? d.web : null);

  SP.prove = function (a, dos) {
    const v = a.verifiche || {}, d = dos || v.indagine || null, P = [], anno = new Date().getFullYear(), ric = a.ricetta || '';
    const vecchio = d && eta(d.quando) > VITA.sito;
    const add = (k, tono, cert, peso, t, det, sv, dico) => P.push({ k, tono, cert: vecchio && cert !== 'conf' && !/^(nosito|mailgen)$/.test(k) ? 'conf' : cert, peso, t, d: det, sv: sv || [], dico: dico || '' });
    if (!haSito(a) && !(d && d.ok)) {
      const c = v.sito ? 'ver' : 'conf', soc = haSocial(a);
      add('nosito', c === 'ver' ? 'ko' : 'in', c, soc ? 24 : 22, c === 'ver' ? 'Non ha un sito suo' : 'Sito non trovato nei dati pubblici', c === 'ver' ? 'Chi lo cerca su Google trova solo la scheda' + (soc ? ' o i social.' : '.') : 'Può esserci: controllalo su Google prima di dirlo.', ['sito'], soc ? 'siete attivi sui social, ma chi vi cerca non trova un vostro sito' : 'chi vi cerca online trova la scheda, ma non un vostro sito');
    } else if (d && !d.ok && !d.nota) {
      const bloccato = /^(401|403|405|406|429|503)$/.test(String(d.stato || ''));   // molti siti respingono i programmi ma si aprono dal browser
      add('rotto', bloccato ? 'in' : 'ko', bloccato ? 'conf' : 'ver', 26, bloccato ? 'Il sito ha respinto il controllo automatico' : 'Il sito non risponde', bloccato ? 'Aprilo tu: spesso dal browser funziona.' : (d.errore || 'errore ' + d.stato) + ': chi lo cerca trova una pagina rotta.', ['restyling'], 'quando ho provato ad aprire il vostro sito, la pagina non si caricava');
    }
    if (d && d.ok) {
      const fermo = d.annoCopyright && anno - d.annoCopyright >= 3;
      if (fermo) add('fermo', 'ko', 'ded', 16, 'Sito fermo dal ' + d.annoCopyright, 'In fondo alla pagina c\'è © ' + d.annoCopyright + ': sembra non aggiornato da ' + (anno - d.annoCopyright) + ' anni.', ['restyling'], 'in fondo al vostro sito c\'è ancora la data ' + d.annoCopyright + ', quindi mi sembra fermo da un po\'');
      if (d.primoArchivio) { const y = +String(d.primoArchivio).slice(0, 4); if (anno - y >= 8 && !(d.annoCopyright && anno - d.annoCopyright < 2)) add('vecchio', 'wa', 'ded', 7, 'Online da ' + (anno - y) + ' anni', 'Il primo salvataggio nell\'archivio del web è del ' + y + '.', ['restyling']); }
      if (d.mobile === false) add('nomobile', 'ko', 'ded', 18, 'Non sembra fatto per il telefono', 'Manca l\'impostazione per i cellulari: provalo dal tuo telefono.', ['restyling'], 'dal telefono mi sembra che il vostro sito si legga male');
      if (d.velocita != null && d.velocita < 50) add('lento', 'ko', 'ver', 18, 'Lento da telefono: ' + d.velocita + '/100', 'Misurato con lo strumento di Google' + (d.caricamento ? ': il contenuto principale arriva dopo ' + d.caricamento : '') + '.', ['restyling'], d.caricamento ? 'aperto dal telefono, il vostro sito impiega ' + String(d.caricamento).replace('.', ',').replace(/\s*s$/, ' secondi') + ' a mostrare il contenuto' : 'aperto dal telefono, il vostro sito è lento a caricarsi');
      else if (d.velocita != null && d.velocita < 75) add('medio', 'wa', 'ver', 7, 'Velocità media: ' + d.velocita + '/100', 'Si può fare meglio.', ['restyling']);
      if (d.https === false) add('nohttps', 'ko', 'ver', 14, 'Senza lucchetto (non sicuro)', 'Il browser può mostrare «Non sicuro» accanto all\'indirizzo.', ['restyling'], 'il browser segnala il vostro sito come «non sicuro», perché manca il lucchetto');
      if (/italiaonline/i.test(d.piattaforma || '')) add('italiaonline', 'in', 'ded', 12, 'Sembra un sito Italiaonline', 'Di solito si paga un rinnovo ogni anno: chiedi quanto e se è contento.', ['restyling']);
      else if (/wix|jimdo|webnode|site123|aruba|ionos|register|google sites|flazio/i.test(d.piattaforma || '')) add('faidate', 'in', 'ded', 8, 'Sito fai-da-te (' + d.piattaforma + ')', 'Se lo fa da solo: offri di toglierglielo di mano.', ['restyling']);
      if (!d.prenotazioni && PRENOTA.test(ric)) add('noprenota', 'wa', 'ded', 10, 'Niente prenotazioni online', 'Sul sito non se ne trovano: chiedi come prenotano oggi.', ['prenota'], 'sul vostro sito non mi sembra si possa prenotare');
      if (!d.privacy) add('noprivacy', 'wa', 'ded', 5, 'Informativa privacy non trovata', 'Nella pagina principale non compare: da controllare.', ['restyling']);
      if ((d.analytics || d.pixel) && !d.cookie) add('cookie', 'wa', 'ded', 4, 'Misura le visite, banner cookie non trovato', 'Il controllo automatico non lo vede: verifica aprendo il sito.', ['restyling']);
      if (!d.piva) add('nopiva', 'wa', 'ded', 3, 'Partita IVA non trovata', 'Di norma va indicata sul sito.', ['restyling']);
    }
    if (d && d.dominioScade) { const g = Math.round((Date.parse(d.dominioScade) - Date.now()) / GIORNO); if (g >= 0 && g < 90) add('scade', 'in', 'ver', 10, 'Il dominio scade tra ' + g + ' giorni', 'Momento giusto per proporre il cambio.', ['restyling']); }
    ((d && d.domini) || []).filter((x) => x.libero).slice(0, 1).forEach((x) => add('libero', 'in', 'ver', 5, x.dominio + ' è libero', 'Il dominio col suo nome si può ancora registrare.', ['sito'], 'l\'indirizzo ' + x.dominio + ' è ancora libero'));
    const w = webDi(d);
    if (w) {
      const c = eta(w.quando || d.quando) > VITA.web || !(w.fonti || []).length ? 'conf' : 'ver', rec = (w.recensioni || []).filter((r) => r && r.voto), g = rec.find((r) => /google/i.test(r.dove)) || rec[0];
      if (g && +g.voto < 4.2) add('voto', 'ko', c, 14, 'Voto basso: ' + String(g.voto).replace('.', ',') + ' su ' + g.dove, 'Il servizio recensioni è l\'aggancio giusto.', ['recensioni']);
      if (g && +g.numero && +g.numero < 40) add('pocherec', 'wa', c, 8, 'Poche recensioni (' + g.numero + ')', 'Chi lo confronta con altri vede meno prove che lavora bene.', ['recensioni'], 'su ' + g.dove + ' avete ' + g.numero + ' recensioni: con clienti contenti possono crescere in fretta');
      if (/^no\b(?! so)/i.test(w.rispondeAlleRecensioni || '')) add('muto', 'in', c, 8, 'Non risponde alle recensioni', 'Lo vedono tutti: rispondere lo facciamo noi.', ['google'], 'alle recensioni dei clienti non trovo risposte da parte vostra');
      if ((w.lamentele || [])[0]) add('lamentela', 'in', c, 10, 'Lamentela ricorrente: ' + w.lamentele[0], 'Collegala a un servizio: spesso è un problema di prenotazioni, attese o informazioni.', /telefon|prenot|attes|rispond/i.test(w.lamentele[0]) ? ['prenota'] : ['google'], 'nelle recensioni torna spesso un tema: «' + w.lamentele[0] + '»');
    }
    const propria = a.email && !GENERICA.test(a.email);
    if (a.email && !propria) add('mailgen', 'wa', 'ver', 5, 'Usa una mail generica', a.email.split('@')[1] + ': con il proprio nome è più professionale.', ['mail']);
    return P.sort((x, y) => y.peso * PESO_CERT[y.cert] - x.peso * PESO_CERT[x.cert]);
  };

  /* quali servizi reggono davvero per questa attività. Assente = nessuna prova: decide il settore. fatto = lo dicono i fatti, non una regola di settore */
  SP.servizi = function (a, P) {
    P = P || SP.prove(a); const d = (a.verifiche || {}).indagine || {}, R = {}, w = webDi(d) || {}, sito = haSito(a) || d.ok;
    const set = (k, si, perche, fatto) => (R[k] = { si, perche, fatto: !!fatto });
    const per = (k) => P.filter((p) => p.sv.includes(k));
    if (sito) {
      set('sito', false, 'ha già un sito', true);
      const g = per('restyling').filter((p) => p.peso >= 7);
      if (g.length) set('restyling', true, g[0].t, true); else if (d.ok) set('restyling', false, 'il sito risulta in ordine', true); else set('restyling', true, 'guarda il sito prima di proporlo');
    } else { set('restyling', false, 'non risulta un sito da rifare', true); set('sito', true, per('sito')[0] ? per('sito')[0].t : 'non ha un sito', !!(a.verifiche || {}).sito); }
    if (d.prenotazioni) set('prenota', false, 'sul sito si prenota già', true); else if (per('prenota').length) set('prenota', true, per('prenota')[0].t, true);
    if (per('recensioni').length) set('recensioni', true, per('recensioni')[0].t, true); else if (B2B.test(a.ricetta || '')) set('recensioni', false, 'lavora con aziende: le recensioni contano poco');
    if ((d.lingue || []).length > 1) set('lingua', false, 'il sito è già in più lingue', true); else if (a.ricetta !== 'ricettivo') set('lingua', false, 'da proporre solo se lavora con l\'estero: chiedilo');
    if (d.negozio) set('shop', false, 'vende già online', true);
    const cerca = [].concat(w.notizie || [], w.chicche || []).find((x) => /assum|cerca(no)? personale|lavora con noi/i.test(x));
    set('lavora', !!cerca, cerca || 'da proporre solo se cerca personale: chiedilo', !!cerca);
    const dom = String(d.dominio || (a.sito || '').replace(/^https?:\/\//i, '').split('/')[0]).replace(/^www\./, ''), sua = [a.email].concat(d.mail || []).find((m) => m && dom && String(m).toLowerCase().endsWith('@' + dom.toLowerCase()));
    if (sua || (a.email && !GENERICA.test(a.email))) set('mail', false, 'ha già la mail col proprio nome', true); else set('mail', true, a.email ? 'usa una mail generica' : 'nessuna mail pubblica trovata', !!a.email);
    return R;
  };

  SP.caso = function (a) {
    const v = a.verifiche || {}, d = v.indagine || null, P = SP.prove(a), n = norm(a.nome), cat = norm(a.categoria), nodi = [], manca = [], w = webDi(d);
    const collega = COLLEGHI.exec(n + ' ' + cat);
    if (collega) nodi.push({ k: 'concorrente', t: 'Lavora nel nostro stesso campo', d: 'Nel nome o nella categoria c\'è «' + collega[0] + '»: più collaboratore che cliente.' });
    const m = !collega && MESTIERI.find((x) => x[0].test(n));
    if (m && (m[2] !== a.ricetta || !m[3].test(cat))) nodi.push({ k: 'settore', t: 'Il nome dice «' + m[1] + '», la scheda dice «' + (a.categoria || '—') + '»', d: 'Aggancio, servizi e prezzi dipendono dal settore.', correggi: { categoria: m[1], ricetta: m[2] } });
    const tel = cifre8(a.telefono), suoi = ((d && d.telefoni) || []).map(cifre8).filter((x) => x.length >= 6);
    const telOk = !!(tel && suoi.includes(tel));
    if (tel && suoi.length && !telOk && !v.telefono) nodi.push({ k: 'telefono', t: 'Sul loro sito c\'è un altro numero', d: 'In scheda ' + a.telefono + ', sul sito ' + d.telefoni[0] + '.' });
    const S = SP.servizi(a, P), sel = (a.offerta && a.offerta.sel) || [];
    const voci = sel.filter((k) => S[k] && !S[k].si && S[k].fatto), num = a.offerta && a.offerta.preventivo && a.offerta.preventivo.numero;
    if (voci.length) nodi.push({ k: 'offerta', voci, t: (num ? 'Il preventivo ' + num : 'La proposta salvata') + ' non regge più in ' + voci.length + (voci.length === 1 ? ' voce' : ' voci'), d: voci.map((k) => S[k].perche).join('; ') + '.' });
    // certezza: quanto ne sappiamo davvero, separata da quanto è interessante
    const fresco = d && eta(d.quando) <= VITA.sito, sitoOk = !!(v.sito || (d && d.ok)), telP = !!(v.telefono || telOk);
    const certezza = Math.round(5 + affidab(a) * 10 + (fresco ? 30 : 0) + (v.google ? 20 : 0) + (sitoOk ? 10 : 0) + (telP ? 10 : 0) + (w ? 15 : 0));
    if (!d) manca.push('indagine sul sito e sul dominio'); else if (!fresco) manca.push('indagine aggiornata (quella che c\'è è vecchia)');
    if (!v.google) manca.push('controllo della scheda Google'); if (!haSito(a) && !sitoOk) manca.push('conferma che il sito non c\'è');
    if (!a.telefono) manca.push('numero di telefono'); if (!w) manca.push('recensioni e notizie');
    // punteggio: settore + prove pesate per certezza (ognuna conta meno della precedente) + possibilità di contatto
    const vs = a.vs || v.vs || VAL_RIC[a.ricetta] || 5, perche = [], rn = ((PB && PB.ricette[a.ricetta]) || {}).nome || a.categoria || '';
    const spinta = Math.min(34, P.reduce((s, p, i) => s + p.peso * PESO_CERT[p.cert] * Math.pow(0.75, i), 0));
    const investe = d && d.ok ? [(d.analytics || d.pixel) && 'misura le visite', d.negozio && 'vende online', (d.lingue || []).length > 1 && 'sito in più lingue'].filter(Boolean) : [];
    let p = 30 + vs * 1.2 + spinta + investe.length * 3 + (a.telefono ? 6 : -12) + (a.email ? 2 : 0) + (affidab(a) < 0.5 ? -4 : 0) - (collega ? 25 : 0);
    const ET = { ver: 'verificato', ded: 'indizio', conf: 'da confermare' };
    if (collega) perche.push(nodi[0].d);
    P.filter((x) => x.peso >= 5).slice(0, 4).forEach((x) => perche.push(x.t + ' (' + ET[x.cert] + ').'));
    if (d && d.ok && !P.some((x) => x.peso >= 7)) perche.push('Il sito è in ordine: punta sulle funzioni che gli mancano, non sul rifarlo.');
    perche.push('Settore «' + rn + '»: ' + (vs >= 11 ? 'prenotazioni, richieste e messaggi automatici rendono molto.' : vs >= 9 ? 'bisogni chiari (clienti nuovi, richieste, preventivi).' : 'margine con i servizi base.'));
    if (investe.length) perche.push('Investe già online: ' + investe.join(', ') + '.');
    if (!a.telefono) perche.push('Nessun telefono nei dati: va cercato su Google.');
    perche.push('Quanto ne sappiamo: ' + certezza + '%.' + (manca.length ? ' Manca: ' + manca.slice(0, 3).join(', ') + '.' : ''));
    const aggancio = P.find((x) => x.dico && x.cert === 'ver') || P.find((x) => x.dico && x.cert === 'ded') || null;
    const bozza = v.bozza, grave = nodi.find((x) => x.k !== 'concorrente');
    const passo = collega ? { k: 'valuta', t: 'Decidi se tenerla: è del nostro campo' } : grave ? { k: 'nodo', t: grave.t } : !fresco ? { k: 'indaga', t: d ? 'Rifai l\'indagine: è vecchia' : 'Indaga: non sappiamo ancora niente di certo' } : !v.google ? { k: 'google', t: 'Controlla la scheda Google' } : !bozza ? { k: 'bozza', t: 'Prepara la bozza' + (aggancio ? ', parti da: ' + aggancio.t.toLowerCase() : '') } : { k: 'pronta', t: 'Pronta da contattare' };
    return { prove: P, punteggio: Math.max(1, Math.min(98, Math.round(p))), certezza, perche, aggancio, nodi, manca, passo, servizi: S, provato: { telefono: telP, sito: sitoOk } };
  };

  const ganciodi = (a) => { const g = SP.GANCIO[a.ricetta], d = (a.verifiche || {}).indagine || {}; return !g || (d.prenotazioni && /prenot/.test(g)) ? 'una presenza online che vi porti clienti' : g; };
  /* le due parti che dipendono dalle prove: il fatto e l'idea che ne segue */
  SP.parti = function (a, c) {
    c = c || SP.caso(a); const g = c.aggancio, b = !!(a.verifiche || {}).bozza, sv = g && g.sv.find((k) => IDEA[k]);
    const idea = sv ? IDEA[sv] : ganciodi(a);
    return { k: g ? g.k : '', dico: g ? g.dico : '', fatto: g ? 'Ho guardato ' + a.nome + ' e una cosa mi ha colpito: ' + g.dico + '.' : 'Ho guardato ' + a.nome + ' e credo che possiamo esservi utili.', idea: (b ? 'Vi ho preparato una proposta concreta: ' : 'Vorrei proporvi una cosa concreta: ') + idea + '.', bozza: b, testoIdea: idea };
  };
  SP.scrivi = function (a) {
    const p = SP.parti(a), caldo = a.stato === 'Interessata', ric = (PB && PB.ricette[a.ricetta]) || {};
    const ogg = (caldo ? 'L\'idea per ' : 'Un\'idea per ') + a.nome;
    const corpo = caldo
      ? 'Buongiorno,\n\ncome d\'accordo, riprendo il discorso su ' + a.nome + '. ' + p.fatto + '\n\n' + p.idea + (ric.obiettivo ? ' L\'obiettivo: ' + ric.obiettivo.replace(/\.$/, '').replace(/^./, (x) => x.toLowerCase()) + '.' : '') + '\n\n' + (p.bozza ? '[Qui la bozza: allega il dossier o il link]' : 'Se siete d\'accordo, preparo una bozza da guardare con calma.') + '\n\nSe vi convince, vi faccio un preventivo preciso su quello che vi serve davvero. Nessun impegno.\n\nUn saluto,\nRadu'
      : 'Buongiorno,\n\nsono Radu di Splash, una piccola realtà di Bologna che crea servizi su misura per le attività della zona.\n\n' + p.fatto + '\n\n' + p.idea + '\n\nSe vi va, ' + (p.bozza ? 'vi mando la bozza' : 'vi mando un esempio') + ' o passo dieci minuti a parlarne. Nessun impegno.\n\nUn saluto,\nRadu';
    return { ogg, corpo, caldo, usa: p.k ? [{ k: p.k, r: 'fatto', dico: p.dico, frase: p.fatto }, { k: p.k, r: 'idea', dico: p.dico, frase: p.idea }] : [] };
  };
  SP.controllo = function (a, t) {
    const voci = [], P = SP.prove(a), d = (a.verifiche || {}).indagine || {}, corpo = t.corpo || '', caldo = /^(Interessata|Appuntamento|Bozza mandata|Proposta|Cliente)$/.test(a.stato), b = !!(a.verifiche || {}).bozza;
    const add = (k, livello, testo, come, auto) => voci.push({ k, livello, testo, come: come || '', auto: !!auto });
    let vive = 0; const visti = {};
    (t.usa || []).forEach((u) => {
      if (!corpo.includes(u.frase)) return;   // l'hai riscritta tu: non è più affare nostro
      const p = P.find((x) => x.k === u.k);
      if (p && p.dico === u.dico && p.cert !== 'conf') { vive++; return; } if (visti[u.k]) return; visti[u.k] = 1;
      add('filo', 'blocca', 'Una frase si appoggia a un fatto che ' + (!p ? 'non risulta più' : p.cert === 'conf' ? 'non è più sicuro' : 'è cambiato') + ': «' + u.dico + '».', 'Si può rifare solo quella frase.', true);
    });
    if (/non (avete|c'è|risulta|trova|trovo|ho trovato|un)( ancora)?( (un|il|nessun))?( vostro)? sito|senza (un )?sito/i.test(corpo)) {
      const p = P.find((x) => x.k === 'nosito');
      if (!p) add('smentito', 'blocca', 'Il testo dice che non hanno un sito, ma un sito c\'è.', 'Togli la frase.'); else if (p.cert === 'conf') add('smentito', 'blocca', 'Il testo dice che non hanno un sito, ma nessuno l\'ha controllato.', 'Cercalo su Google e spunta «Ho aperto il sito».');
    }
    if (d.prenotazioni && /non[^.\n]{0,40}prenotar?/i.test(corpo)) add('smentito', 'blocca', 'Il testo dice che non si può prenotare, ma sul sito le prenotazioni ci sono.', 'Togli la frase.');
    if (/\[[^\]\n]{3,}\]/.test(corpo)) add('segnaposto', b ? 'avviso' : 'blocca', b ? 'C\'è un segnaposto: si sostituisce da solo se lasci spuntata la bozza.' : 'C\'è ancora un segnaposto tra parentesi quadre.', b ? '' : 'Allega la bozza o togli la riga.');
    const ver = SP.verifica(Object.assign({}, a, { fonti: ['scheda'], stato: '' }), { oggetto: t.ogg || '', corpo });
    ver.voci.filter((x) => x.livello !== 'ok' && /^(Testo|Fatti|Destinatario)$/.test(x.area)).forEach((x) => { if (caldo && /Prezzo nella mail/.test(x.testo)) return; add('verificatore', x.livello, x.testo, x.come); });
    if (!caldo && !(a.verifiche || {}).google) add('google', 'avviso', 'Nessuno ha ancora guardato la loro scheda Google.', '');
    if ((t.usa || []).length === 0 || (!vive && !voci.some((x) => x.k === 'filo') && !(t.usa || []).some((u) => !corpo.includes(u.frase)))) add('generica', 'avviso', 'È generica: non cita niente di vero su di loro.', d.quando ? '' : 'Fai prima l\'indagine.');
    const blocchi = voci.filter((x) => x.livello === 'blocca').length;
    return { voci, blocchi, avvisi: voci.length - blocchi, ok: !blocchi };
  };
  /* corregge soltanto le frasi segnate come riparabili; si ferma appena un giro non migliora (massimo 3) */
  SP.ripara = function (a, t) {
    let r = Object.assign({}, t), c = SP.controllo(a, r), giri = 0;
    while (giri < 3 && c.voci.some((x) => x.auto)) {
      giri++; const n = SP.parti(a), vive = SP.prove(a), prova = Object.assign({}, r, { usa: [] });
      (r.usa || []).forEach((u) => {
        const p = vive.find((x) => x.k === u.k);
        if ((p && p.dico === u.dico && p.cert !== 'conf') || !prova.corpo.includes(u.frase)) { prova.usa.push(u); return; }
        const nuova = n[u.r]; prova.corpo = prova.corpo.replace(u.frase, () => nuova);
        if (n.k) prova.usa.push({ k: n.k, r: u.r, dico: n.dico, frase: nuova });
      });
      const c2 = SP.controllo(a, prova); if (c2.blocchi >= c.blocchi) break; r = prova; c = c2;
    }
    return Object.assign(r, { giri });
  };

  /* memoria delle decisioni: cosa è cambiato e cosa si sapeva in quel momento */
  SP.ricorda = function (a, da, dopo) {
    const c = SP.caso(a), v = (a.verifiche = Object.assign({}, a.verifiche)), top = c.prove.find((p) => p.cert !== 'conf');
    v.decisioni = (v.decisioni || []).concat({ il: new Date().toISOString(), da, a: dopo, p: c.punteggio, c: c.certezza, perche: top ? top.t : 'solo dati di base' }).slice(-12);
    return a;
  };
  /* abitudini: servizi sempre tolti o sempre aggiunti a mano in almeno 3 proposte dello stesso settore. Un solo caso contrario le annulla */
  SP.abitudini = function (att, ricetta) {
    const O = att.filter((x) => x.ricetta === ricetta && x.offerta && Array.isArray(x.offerta.sugg) && Array.isArray(x.offerta.sel)).map((x) => x.offerta), tutti = [...new Set(O.flatMap((o) => o.sugg.concat(o.sel)))];
    const base = /^(sito|restyling|mail)$/;   // questi dipendono dalle prove, non dalle abitudini
    return { casi: O.length,
      tolti: tutti.filter((k) => !base.test(k) && O.filter((o) => o.sugg.includes(k)).length >= 3 && !O.some((o) => o.sel.includes(k))),
      aggiunti: tutti.filter((k) => !base.test(k) && O.filter((o) => !o.sugg.includes(k) && o.sel.includes(k)).length >= 3 && O.every((o) => o.sel.includes(k))) };
  };
  /* chi indagare adesso: solo schede vive, senza dossier o con dossier vecchio, le più promettenti prima */
  SP.daIndagare = function (att, falliti) {
    const L = /^(Selezionata|Da verificare|Pre-contatto|Da chiamare|Da scrivere|Interessata|Appuntamento)$/;
    return att.filter((a) => { const d = (a.verifiche || {}).indagine; return L.test(a.stato) && !(d && eta(d.quando) <= VITA.sito) && !((falliti || {})[a.id] > Date.now() - GIORNO) && !SP.caso(a).nodi.some((n) => n.k === 'concorrente'); })
      .map((a) => ({ a, o: SP.caso(a).punteggio + (haSito(a) ? 15 : 0) + (/Interessata|Appuntamento/.test(a.stato) ? 40 : 0) })).sort((x, y) => y.o - x.o).map((x) => x.a);
  };
  /* tutto quello che serve a Claude per lavorare senza chiedere di nuovo */
  SP.riassunto = function (a) {
    const c = SP.caso(a), v = a.verifiche || {}, o = a.offerta || {}, ET = { ver: 'verificato', ded: 'indizio', conf: 'da confermare' }, w = webDi(v.indagine), R = [];
    R.push('SCHEDA ' + a.nome + ' · ' + a.categoria + ' · ' + [a.indirizzo, a.comune].filter(Boolean).join(', ') + ' · tel ' + (a.telefono || '—') + ' · mail ' + (a.email || '—') + ' · sito ' + (a.sito || '—') + ' · stato ' + a.stato + ' · id ' + a.id);
    R.push('PUNTEGGIO ' + c.punteggio + ', certezza ' + c.certezza + '%');
    if (c.prove.length) R.push('FATTI:\n' + c.prove.slice(0, 10).map((p) => '- [' + ET[p.cert] + '] ' + p.t + '. ' + p.d).join('\n'));
    if (w && w.sintesi) R.push('SUL WEB: ' + w.sintesi);
    if (c.nodi.length) R.push('DA CHIARIRE:\n' + c.nodi.map((n) => '- ' + n.t + '. ' + n.d).join('\n'));
    if (c.manca.length) R.push('NON SAPPIAMO ANCORA: ' + c.manca.join(', '));
    if ((o.sel || []).length) R.push('PROPOSTA' + (o.preventivo ? ' ' + o.preventivo.numero : '') + ': ' + o.sel.join(', ') + (o.attivazione ? ' · ' + o.attivazione + ' € + ' + o.mese + ' €/mese' : ''));
    if (v.bozza) R.push('BOZZA: ' + (v.bozza.link || v.bozza.nome));
    if ((v.decisioni || []).length) R.push('DECISIONI: ' + v.decisioni.slice(-4).map((x) => String(x.il).slice(0, 10) + ' ' + x.da + ' → ' + x.a + ' (' + x.perche + ')').join('; '));
    if (a.note) R.push('NOTE: ' + String(a.note).slice(0, 600));
    R.push('Usa come certi solo i fatti «verificato». Non scrivere come vero ciò che è «da confermare».');
    return R.join('\n').slice(0, 3900);
  };
  SP.chiediRicerca = (a) => 'Cerca sul web pubblico questa attività: ' + [a.nome, a.categoria, a.indirizzo, a.comune, a.telefono].filter(Boolean).join(', ') + '.\nMi servono recensioni (lodi e lamentele ricorrenti), se rispondono, notizie, curiosità utili, concorrenti vicini. Solo informazioni pubbliche e di lavoro, niente vita privata. Non inventare: se un dato non c\'è lascialo vuoto. Ogni recensione deve avere la fonte.\nRispondi solo con questo JSON:\n{"trovata":true,"sintesi":"2 frasi","dal":"anno","recensioni":[{"dove":"Google","voto":4.3,"numero":210}],"lodi":["max 3"],"lamentele":["max 3"],"rispondeAlleRecensioni":"sì/no/a volte/non so","chiDecide":"solo se pubblicato in un contesto di lavoro","notizie":["max 3, con anno"],"chicche":["max 4"],"concorrenti":[{"nome":"","meglio":""}],"agganci":["max 3"],"apertura":"frase per aprire la telefonata","fonti":[{"t":"nome fonte","u":"https://…"}]}';
  SP.leggiRisposta = function (txt) {
    const m = String(txt || '').match(/\{[\s\S]*\}/); let j; try { j = JSON.parse(m[0]); } catch (e) { return null; }
    if (!j || typeof j !== 'object' || !('trovata' in j || j.sintesi || Array.isArray(j.recensioni))) return null;
    const s = (x, n) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim().slice(0, n || 220) : ''), L = (x, n) => (Array.isArray(x) ? x : []).map((y) => s(y)).filter(Boolean).slice(0, n), num = (x) => { const y = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(y) ? y : 0; }, O = (x) => (Array.isArray(x) ? x : []).filter((y) => y && typeof y === 'object');
    return { da: 'Claude', quando: new Date().toISOString(), trovata: j.trovata !== false, sintesi: s(j.sintesi, 400), dal: s(j.dal, 20), recensioni: O(j.recensioni).map((r) => ({ dove: s(r.dove, 40), voto: num(r.voto), numero: Math.round(num(r.numero)) })).filter((r) => r.dove && r.voto > 0 && r.voto <= 10).slice(0, 5), lodi: L(j.lodi, 3), lamentele: L(j.lamentele, 3), rispondeAlleRecensioni: s(j.rispondeAlleRecensioni, 20), chiDecide: s(j.chiDecide, 120), notizie: L(j.notizie, 3), chicche: L(j.chicche, 4), concorrenti: O(j.concorrenti).map((c) => ({ nome: s(c.nome, 80), meglio: s(c.meglio) })).filter((c) => c.nome).slice(0, 4), agganci: L(j.agganci, 3), apertura: s(j.apertura, 300), fonti: O(j.fonti).map((f) => ({ t: s(f.t, 80), u: s(f.u, 400) })).filter((f) => /^https:\/\/[^\s"'<>]+$/i.test(f.u)).slice(0, 10) };
  };
})();
