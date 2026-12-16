/* ================= FATTURE · NUCLEO CONDIVISO =================
 * Stesso codice nella pagina (questo file) e nel backend (copia identica in Code.gs, controllata dai test):
 * calcoli in centesimi, controlli dei dati fiscali, file XML FatturaPA (FPR12) per il regime forfettario.
 * Regole forfettario: niente IVA (natura N2.2, regime RF19), bollo virtuale 2 € se l'importo supera 77,47 €,
 * dicitura di legge in causale, eventuale rivalsa INPS 4% (solo iscritti alla Gestione separata). */
var FC = (function () {
  var SOGLIA_BOLLO = 7747, BOLLO = 200;
  var DICITURA = 'Operazione effettuata ai sensi dell\'art. 1, commi da 54 a 89, della Legge n. 190/2014 - regime forfettario. Operazione senza applicazione dell\'IVA ai sensi dell\'art. 1, comma 58, Legge n. 190/2014. Compenso non soggetto a ritenuta d\'acconto ai sensi dell\'art. 1, comma 67, Legge n. 190/2014.';
  var DICITURA_BOLLO = 'Imposta di bollo da 2 euro assolta in modo virtuale ai sensi del D.M. 17/06/2014.';
  var MODALITA = { MP01: 'Contanti', MP02: 'Assegno', MP05: 'Bonifico', MP08: 'Carta di pagamento' };
  function cent(n) { var x = Math.round(Number(String(n == null ? '' : n).replace(',', '.')) * 100); return isFinite(x) ? x : 0; }
  function euro(c) { return (c / 100).toFixed(2); }
  function euroIt(c) { var s = (Math.abs(c) / 100).toFixed(2).split('.'); return (c < 0 ? '-' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + s[1] + ' €'; }
  function qta(q) { var x = Number(String(q == null ? '' : q).replace(',', '.')); return isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : 0; }

  /* totali: tutto in centesimi, arrotondamento riga per riga come fa lo SdI */
  function totali(righe, opz) {
    opz = opz || {};
    var linee = (righe || []).map(function (r) { var q = qta(r.quantita), p = cent(r.prezzo); return { descrizione: String(r.descrizione || '').trim(), quantita: q, prezzo: p, totale: Math.round(q * p) }; });
    var imponibile = 0; linee.forEach(function (l) { imponibile += l.totale; });
    var rivalsa = opz.rivalsa ? Math.round(imponibile * 4 / 100) : 0;
    var base = imponibile + rivalsa;
    var bollo = base > SOGLIA_BOLLO ? BOLLO : 0;
    var bolloCliente = bollo && opz.bolloAlCliente !== false ? bollo : 0;
    return { linee: linee, imponibile: imponibile, rivalsa: rivalsa, base: base, bollo: bollo, bolloCliente: bolloCliente, totale: base + bolloCliente };
  }

  /* ---- controlli ---- */
  function pivaValida(p) {
    p = String(p || '').replace(/\s/g, ''); if (!/^\d{11}$/.test(p) || /^0{11}$/.test(p)) return false;
    var s = 0; for (var i = 0; i < 10; i++) { var d = +p[i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; }
    return (10 - s % 10) % 10 === +p[10];
  }
  function cfValido(c) {
    c = String(c || '').toUpperCase().replace(/\s/g, '');
    if (/^\d{11}$/.test(c)) return pivaValida(c);
    if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(c)) return false;
    var D = { 0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21, A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23 };
    var s = 0; for (var i = 0; i < 15; i++) { var ch = c[i]; s += i % 2 ? (/\d/.test(ch) ? +ch : ch.charCodeAt(0) - 65) : D[ch]; }
    return String.fromCharCode(65 + s % 26) === c[15];
  }
  function ibanValido(i) {
    i = String(i || '').toUpperCase().replace(/\s/g, ''); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(i)) return false;
    if (i.slice(0, 2) === 'IT' && i.length !== 27) return false;
    var r = (i.slice(4) + i.slice(0, 4)).replace(/[A-Z]/g, function (ch) { return String(ch.charCodeAt(0) - 55); }), m = 0;
    for (var k = 0; k < r.length; k++) m = (m * 10 + +r[k]) % 97;
    return m === 1;
  }
  var reMail = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i;
  function erroriEmittente(e) {
    e = e || {}; var x = [];
    if (!String(e.nome || '').trim() || !String(e.cognome || '').trim()) x.push('Nome e cognome del titolare');
    if (!pivaValida(e.piva)) x.push('Partita IVA (11 cifre, valida)');
    if (!cfValido(e.cf)) x.push('Codice fiscale del titolare');
    if (!String(e.indirizzo || '').trim()) x.push('Indirizzo della sede');
    if (!/^\d{5}$/.test(String(e.cap || ''))) x.push('CAP (5 cifre)');
    if (!String(e.comune || '').trim()) x.push('Comune');
    if (!/^[A-Z]{2}$/.test(String(e.provincia || '').toUpperCase())) x.push('Provincia (sigla di 2 lettere)');
    if (e.iban && !ibanValido(e.iban)) x.push('IBAN non valido');
    if (e.email && !reMail.test(e.email)) x.push('Email non valida');
    if (e.pec && !reMail.test(e.pec)) x.push('PEC non valida');
    return x;
  }
  function erroriCliente(c) {
    c = c || {}; var x = [], it = (c.nazione || 'IT').toUpperCase() === 'IT';
    if (c.tipo === 'privato') { if (!String(c.nome || '').trim() || !String(c.cognome || '').trim()) x.push('Nome e cognome del cliente'); }
    else if (!String(c.denominazione || '').trim()) x.push('Ragione sociale del cliente');
    if (it) {
      if (c.tipo === 'privato') { if (!cfValido(c.cf)) x.push('Codice fiscale del cliente'); }
      else if (!pivaValida(c.piva) && !cfValido(c.cf)) x.push('Partita IVA o codice fiscale del cliente');
      if (c.piva && !pivaValida(c.piva)) x.push('Partita IVA del cliente non valida');
      if (!/^\d{5}$/.test(String(c.cap || ''))) x.push('CAP del cliente');
      if (!/^[A-Z]{2}$/.test(String(c.provincia || '').toUpperCase())) x.push('Provincia del cliente');
      if (c.codiceDestinatario && !/^[A-Z0-9]{7}$/.test(String(c.codiceDestinatario).toUpperCase())) x.push('Codice destinatario (7 caratteri)');
    }
    if (!String(c.indirizzo || '').trim()) x.push('Indirizzo del cliente');
    if (!String(c.comune || '').trim()) x.push('Comune del cliente');
    if (c.pec && !reMail.test(c.pec)) x.push('PEC del cliente non valida');
    return x;
  }
  function erroriFattura(f) {
    var x = [], t = totali(f.righe, f.opzioni);
    if (!t.linee.length) x.push('Almeno una riga');
    t.linee.forEach(function (l, i) { if (!l.descrizione) x.push('Descrizione della riga ' + (i + 1)); if (!l.quantita) x.push('Quantità della riga ' + (i + 1)); if (l.prezzo <= 0) x.push('Prezzo della riga ' + (i + 1)); });
    if (f.tipo === 'TD04' && !(f.collegata && f.collegata.numero)) x.push('Fattura a cui si riferisce la nota di credito');
    var m = (f.opzioni || {}).modalita || 'MP05';
    if (!MODALITA[m]) x.push('Modalità di pagamento');
    return x.concat(erroriCliente(f.cliente));
  }

  /* ---- XML FatturaPA ---- */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;'); }
  function pulito(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[‘’]/g, '\'').replace(/[“”]/g, '"').replace(/–|—/g, '-').replace(/€/g, 'EUR').replace(/[^ -ÿ\s]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 1000); }   /* lo SdI accetta solo caratteri latini */
  function tag(n, v) { return '<' + n + '>' + esc(v) + '</' + n + '>'; }
  function progressivo(f) {   /* 5 caratteri alfanumerici, unico per anno + numero + tentativo d'invio */
    var t = Math.min(9, +((f.sdi || {}).tentativi || 0));
    var v = ((+f.anno % 100) * 10000 + (+f.numero % 10000)) * 10 + t;
    var s = v.toString(36).toUpperCase(); while (s.length < 5) s = '0' + s; return s;
  }
  function nomeFile(f, e) { return 'IT' + String(e.cf || '').toUpperCase() + '_' + progressivo(f) + '.xml'; }
  function sede(o) {
    var it = (o.nazione || 'IT').toUpperCase() === 'IT';
    return '<Sede>' + tag('Indirizzo', pulito(o.indirizzo, 60)) + (o.civico ? tag('NumeroCivico', pulito(o.civico, 8)) : '') +
      tag('CAP', it ? String(o.cap) : '00000') + tag('Comune', pulito(o.comune, 60)) + (it && o.provincia ? tag('Provincia', String(o.provincia).toUpperCase()) : '') + tag('Nazione', (o.nazione || 'IT').toUpperCase()) + '</Sede>';
  }
  function xml(f, e) {
    var t = totali(f.righe, f.opzioni), o = f.opzioni || {}, c = f.cliente || {}, it = (c.nazione || 'IT').toUpperCase() === 'IT';
    var codDest = it ? String(c.codiceDestinatario || '0000000').toUpperCase() : 'XXXXXXX';
    var causali = [], d = (o.causale ? pulito(o.causale, 600) + ' ' : '') + DICITURA + (t.bollo ? ' ' + DICITURA_BOLLO : '');
    for (var i = 0; i < d.length; i += 200) causali.push(d.slice(i, i + 200));
    var anaCli = c.tipo === 'privato' ? '<Anagrafica>' + tag('Nome', pulito(c.nome, 60)) + tag('Cognome', pulito(c.cognome, 60)) + '</Anagrafica>' : '<Anagrafica>' + tag('Denominazione', pulito(c.denominazione, 80)) + '</Anagrafica>';
    var idCli = (c.piva && pivaValida(c.piva) ? '<IdFiscaleIVA>' + tag('IdPaese', (c.nazione || 'IT').toUpperCase()) + tag('IdCodice', String(c.piva).replace(/\s/g, '')) + '</IdFiscaleIVA>' : '') +
      (c.cf ? tag('CodiceFiscale', String(c.cf).toUpperCase().replace(/\s/g, '')) : '');
    if (!it && !c.piva) idCli = '<IdFiscaleIVA>' + tag('IdPaese', (c.nazione || '').toUpperCase()) + tag('IdCodice', pulito(c.idEstero || '99999999999', 28)) + '</IdFiscaleIVA>';
    var linee = t.linee.map(function (l, k) {
      return '<DettaglioLinee>' + tag('NumeroLinea', k + 1) + tag('Descrizione', pulito(l.descrizione, 1000)) + tag('Quantita', l.quantita.toFixed(2)) +
        tag('PrezzoUnitario', euro(l.prezzo)) + tag('PrezzoTotale', euro(l.totale)) + tag('AliquotaIVA', '0.00') + tag('Natura', 'N2.2') + '</DettaglioLinee>';
    });
    var riepilogo = '<DatiRiepilogo>' + tag('AliquotaIVA', '0.00') + tag('Natura', 'N2.2') + tag('ImponibileImporto', euro(t.base)) + tag('Imposta', '0.00') + tag('RiferimentoNormativo', 'Art. 1, commi 54-89, L. 190/2014 - regime forfettario') + '</DatiRiepilogo>';
    if (t.bolloCliente) {
      linee.push('<DettaglioLinee>' + tag('NumeroLinea', linee.length + 1) + tag('Descrizione', 'Rimborso imposta di bollo') + tag('Quantita', '1.00') + tag('PrezzoUnitario', euro(t.bolloCliente)) + tag('PrezzoTotale', euro(t.bolloCliente)) + tag('AliquotaIVA', '0.00') + tag('Natura', 'N1') + '</DettaglioLinee>');
      riepilogo += '<DatiRiepilogo>' + tag('AliquotaIVA', '0.00') + tag('Natura', 'N1') + tag('ImponibileImporto', euro(t.bolloCliente)) + tag('Imposta', '0.00') + tag('RiferimentoNormativo', 'Escluso art. 15 DPR 633/72') + '</DatiRiepilogo>';
    }
    var m = o.modalita || 'MP05';
    var pag = '<DatiPagamento>' + tag('CondizioniPagamento', 'TP02') + '<DettaglioPagamento>' + tag('ModalitaPagamento', m) + (f.scadenza ? tag('DataScadenzaPagamento', String(f.scadenza).slice(0, 10)) : '') +
      tag('ImportoPagamento', euro(t.totale)) + (m === 'MP05' && e.iban ? tag('IBAN', String(e.iban).toUpperCase().replace(/\s/g, '')) : '') + '</DettaglioPagamento></DatiPagamento>';
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<p:FatturaElettronica versione="FPR12" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<FatturaElettronicaHeader><DatiTrasmissione><IdTrasmittente>' + tag('IdPaese', 'IT') + tag('IdCodice', String(e.cf).toUpperCase()) + '</IdTrasmittente>' + tag('ProgressivoInvio', progressivo(f)) + tag('FormatoTrasmissione', 'FPR12') + tag('CodiceDestinatario', codDest) +
      (codDest === '0000000' && c.pec ? tag('PECDestinatario', c.pec) : '') + '</DatiTrasmissione>' +
      '<CedentePrestatore><DatiAnagrafici><IdFiscaleIVA>' + tag('IdPaese', 'IT') + tag('IdCodice', String(e.piva).replace(/\s/g, '')) + '</IdFiscaleIVA>' + tag('CodiceFiscale', String(e.cf).toUpperCase()) +
      '<Anagrafica>' + tag('Nome', pulito(e.nome, 60)) + tag('Cognome', pulito(e.cognome, 60)) + '</Anagrafica>' + tag('RegimeFiscale', 'RF19') + '</DatiAnagrafici>' + sede(e) +
      (e.telefono || e.email ? '<Contatti>' + (e.telefono ? tag('Telefono', pulito(e.telefono, 12)) : '') + (e.email ? tag('Email', e.email) : '') + '</Contatti>' : '') + '</CedentePrestatore>' +
      '<CessionarioCommittente><DatiAnagrafici>' + idCli + anaCli + '</DatiAnagrafici>' + sede(c) + '</CessionarioCommittente></FatturaElettronicaHeader>' +
      '<FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento>' + tag('TipoDocumento', f.tipo === 'TD04' ? 'TD04' : 'TD01') + tag('Divisa', 'EUR') + tag('Data', String(f.data).slice(0, 10)) + tag('Numero', f.numero + '/' + f.anno) +
      (t.bollo ? '<DatiBollo>' + tag('BolloVirtuale', 'SI') + tag('ImportoBollo', euro(t.bollo)) + '</DatiBollo>' : '') +
      (t.rivalsa ? '<DatiCassaPrevidenziale>' + tag('TipoCassa', 'TC22') + tag('AlCassa', '4.00') + tag('ImportoContributoCassa', euro(t.rivalsa)) + tag('ImponibileCassa', euro(t.imponibile)) + tag('AliquotaIVA', '0.00') + tag('Natura', 'N2.2') + '</DatiCassaPrevidenziale>' : '') +
      tag('ImportoTotaleDocumento', euro(t.totale)) + causali.map(function (x) { return tag('Causale', x); }).join('') + '</DatiGeneraliDocumento>' +
      (f.tipo === 'TD04' && f.collegata ? '<DatiFattureCollegate>' + tag('IdDocumento', f.collegata.numero) + (f.collegata.data ? tag('Data', String(f.collegata.data).slice(0, 10)) : '') + '</DatiFattureCollegate>' : '') +
      '</DatiGenerali><DatiBeniServizi>' + linee.join('') + riepilogo + '</DatiBeniServizi>' + pag + '</FatturaElettronicaBody></p:FatturaElettronica>\n';
  }
  return { SOGLIA_BOLLO: SOGLIA_BOLLO, BOLLO: BOLLO, DICITURA: DICITURA, DICITURA_BOLLO: DICITURA_BOLLO, MODALITA: MODALITA, cent: cent, euro: euro, euroIt: euroIt, totali: totali,
    pivaValida: pivaValida, cfValido: cfValido, ibanValido: ibanValido, erroriEmittente: erroriEmittente, erroriCliente: erroriCliente, erroriFattura: erroriFattura, xml: xml, nomeFile: nomeFile, progressivo: progressivo };
})();
