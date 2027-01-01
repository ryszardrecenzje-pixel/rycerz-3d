// Gra ze znajomym przez kod zaproszenia, tak jak w gra3d i na tej samej bazie Firebase (te same reguły: pokoje/{kod}/goscie/{uid}).
// Firestore służy tylko do zapoznania: gość wpisuje ofertę, gospodarz odpowiedź, a potem przeglądarki rozmawiają bezpośrednio (WebRTC).
// Gdy sieć na to nie pozwala (częste w internecie z telefonu), wiadomości idą przez Realtime Database, jak w przekaznik.js z gra3d: wspolne/{kod}/goscie/{uid}.
// shortcut: baza ma około 360 MB pobrań dziennie, razem z gra3d; to jakieś 3 godziny gry tą drogą, potem potrzebny TURN.
const FIREBASE = { apiKey: 'AIzaSyDschMmG8nDiBWX74pS00lGW0jJV_PCzv4', authDomain: 'rpg-game-ec1a7.firebaseapp.com', projectId: 'rpg-game-ec1a7', appId: '1:864864644405:web:ad0f4611def6620552b07c' };
const BIBLIOTEKI = [['app', 'sha384-Znt+uHtXAdOhiGTGyIwmBNXlsc5TOAuAzcCG0eAE2dulpw9KiB0JhB34uEGwuHs8'], ['auth', 'sha384-A6cYBBWGHa59uc1lMxnsMCEdmpRGH6sFBcvsp5iy586ULeLLZp7CTav7jH/SrDcr']];
const ADRES = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/`, STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const BAZA = ['https://rpg-game-ec1a7-default-rtdb.europe-west1.firebasedatabase.app', 'sha384-bxthWBFbDQRHfmrJ6yGiBoCxx6xSawwY/otNj98pv8kztfxUB2XflWe0n88/0qIv'], ZAPAS = 'zapas', BEZPOSREDNIO = 9000;
const ZNAKI = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', KLUCZ = 'rycerz3d-pokoj', WERSJA = 'rycerz1:', GODZIN = 12;
export const DOBRY_KOD = /^[A-HJ-NP-Z2-9]{8}$/;
const czekaj = (ms) => new Promise((ok) => setTimeout(ok, ms));
class Blad extends Error { constructor(tekst, rodzaj) { super(tekst); this.rodzaj = rodzaj; } }

// { kod, gospodarz, pc, kanal, otwarte }; jedna gra naraz. na: reakcje gry, ustawia je gra.js.
let w = null, konto = null;
export const na = { zapas() {}, polaczono() {}, wiadomosc() {}, rozlaczono() {} };
export const siec = { get jest() { return !!w; }, get gosc() { return !!w && !w.gospodarz; }, get kod() { return w?.kod ?? ''; }, get polaczona() { return !!w?.otwarte; }, get wolna() { return !!w?.kanal?.zapas; } }; // wolna: przez serwer

// ---------- konto i baza ----------
const wczytaj = (nazwa, odcisk) => new Promise((ok, zle) => { const s = document.createElement('script'); s.src = `https://www.gstatic.com/firebasejs/12.7.0/firebase-${nazwa}-compat.js`; s.integrity = odcisk; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); zle(new Blad('Nie udało się wczytać logowania. Sprawdź internet.')); }; document.head.append(s); });
const BLEDY = { 'auth/popup-closed-by-user': 'Okno logowania zostało zamknięte.', 'auth/cancelled-popup-request': 'Okno logowania zostało zamknięte.', 'auth/popup-blocked': 'Przeglądarka zablokowała okno logowania. Kliknij jeszcze raz.', 'auth/network-request-failed': 'Brak połączenia z internetem.', 'auth/unauthorized-domain': 'Ten adres strony nie jest dopuszczony do logowania.' };
async function zaloguj() {
  if (!window.firebase?.auth) for (const x of BIBLIOTEKI) await wczytaj(...x);
  const { firebase } = window; if (!firebase.apps.length) { firebase.initializeApp(FIREBASE); firebase.auth().languageCode = 'pl'; }
  konto = await new Promise((ok) => { const stop = firebase.auth().onAuthStateChanged((k) => { setTimeout(() => stop()); ok(k); }); });
  if (!konto) try { konto = (await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider())).user; } catch (b) { throw new Blad(BLEDY[b?.code] ?? `Logowanie się nie udało (${b?.code ?? 'nieznany błąd'}).`); }
}
async function baza(sciezka, opcje = {}) {
  let o; try { o = await fetch(ADRES + sciezka, { signal: AbortSignal.timeout(15000), ...opcje, headers: { Authorization: 'Bearer ' + await konto.getIdToken(), 'Content-Type': 'application/json' } }); } catch { throw new Blad('Brak połączenia z serwerem zaproszeń.'); }
  if (o.ok) return o.json(); if (o.status === 404) return null;
  throw new Blad(o.status === 429 ? 'Serwer zaproszeń ma dziś za dużo zapytań. Spróbuj jutro.' : `Serwer zaproszeń odmawia (${o.status}).`, o.status);
}
const pola = (o) => JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }])) }), zPol = (d) => ({ oferta: d?.fields?.oferta?.stringValue ?? '', odpowiedz: d?.fields?.odpowiedz?.stringValue ?? '' });
const wpis = (kod, uid) => `pokoje/${kod}/goscie/${uid}`;

// ---------- łącze ----------
function lacze(g) {
  const pc = new RTCPeerConnection({ iceServers: STUN }), kanal = pc.createDataChannel('gra', { negotiated: true, id: 1 });
  Object.assign(g, { pc, kanal, otwarte: false });
  kanal.onopen = () => otwarto(g, pc); kanal.onmessage = (e) => odebrano(g, pc, e.data);
  kanal.onclose = () => zerwano(g, pc); pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) zerwano(g, pc); };
  return pc;
}
const otwarto = (g, pc) => { if (g.pc === pc && w === g && !g.otwarte) { g.otwarte = true; na.polaczono(); } };
const odebrano = (g, pc, tekst) => { if (w !== g || g.pc !== pc) return; let d; try { d = JSON.parse(tekst); } catch { return; } if (d && typeof d === 'object') na.wiadomosc(d); };
function zerwano(g, pc) { if (g.pc !== pc) return; const bylo = g.otwarte; g.pc = g.kanal = null; g.otwarte = false; pc.close(); if (bylo && w === g) { if (!g.gospodarz) w = null; na.rozlaczono(); } }
const czekajNaOtwarcie = async (g, pc, ms) => { for (const od = Date.now(); w === g && g.pc === pc && !g.otwarte && Date.now() - od < ms;) await czekaj(200); };
// Łącze przez serwer udaje kanał WebRTC. Każda strona ma kolejkę wiadomości, a odbiorca kasuje przeczytane.
async function laczeZapasowe(g, uid) {
  const { firebase } = window; if (!firebase.database) await wczytaj('database', BAZA[1]);
  const db = firebase.app().database(BAZA[0]), pokoj = db.ref('wspolne/' + g.kod), wp = pokoj.child('goscie/' + uid), [moje, cudze] = g.gospodarz ? ['odG', 'doG'] : ['doG', 'odG']; db.goOnline();
  if (g.gospodarz) { await pokoj.update({ gospodarz: konto.uid, od: firebase.database.ServerValue.TIMESTAMP }); await pokoj.onDisconnect().remove(); await wp.remove(); }
  if (w !== g) return null;
  let wDrodze = 0, byl = false, zamkniete = false; const q = wp.child(cudze + '/p'), jest = wp.child('jest');
  const pc = { close() { if (zamkniete) return; zamkniete = true; q.off(); jest.off(); (g.gospodarz && w !== g ? pokoj : wp).remove().catch(() => { /* zniknie po rozłączeniu */ }); setTimeout(() => { if (!w?.kanal?.zapas) db.goOffline(); }, 1500); } };
  // Trzy niepotwierdzone wiadomości to już zator: wyslij() wtedy odmawia i gra wyśle nowszy obraz później.
  const kanal = { zapas: true, readyState: 'open', get bufferedAmount() { return wDrodze * 70000; }, send(t) { wDrodze++; wp.child(moje + '/p').push(t).catch(() => { /* łącze już zamknięte */ }).finally(() => { wDrodze--; }); } };
  Object.assign(g, { pc, kanal, otwarte: false }); const blad = () => zerwano(g, pc);
  q.on('child_added', (z) => { const t = z.val(); z.ref.remove().catch(() => { /* łącze już zamknięte */ }); odebrano(g, pc, t); }, blad);
  if (!g.gospodarz) { await wp.onDisconnect().remove(); await jest.set(true); }
  jest.on('value', (z) => { if (z.val()) { byl = true; otwarto(g, pc); } else if (byl) blad(); }, blad);
  return pc;
}
// Po 3 sekundach wysyłamy adresy, które już są.
const adresy = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); setTimeout(ok, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') ok(); }); });
export function wyslij(d) { const k = w?.kanal; if (!w?.otwarte || k.readyState !== 'open' || k.bufferedAmount > 200000) return false; k.send(typeof d === 'string' ? d : JSON.stringify(d)); return true; }

export async function stworz() {
  await zaloguj(); const stary = localStorage.getItem(KLUCZ); if (DOBRY_KOD.test(stary)) await baza('pokoje/' + stary, { method: 'DELETE' }).catch(() => { /* pokój już zniknął */ });
  const kod = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => ZNAKI[x % ZNAKI.length]).join('');
  await baza('pokoje/' + kod, { method: 'PATCH', body: JSON.stringify({ fields: { zalozyl: { stringValue: konto.uid }, wygasa: { timestampValue: new Date(Date.now() + GODZIN * 36e5).toISOString() } } }) });
  try { localStorage.setItem(KLUCZ, kod); } catch { /* pokój i tak wygaśnie */ }
  w = { kod, gospodarz: true, od: Date.now() }; pilnuj(w); return kod;
}
// Gospodarz zagląda, czy ktoś puka. Po pięciu minutach rzadziej, bo baza ma dzienny limit.
async function pilnuj(g) {
  let ostatnia = '';
  while (w === g) {
    if (!g.otwarte) try {
      for (const x of await baza(`pokoje/${g.kod}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'goscie' }], limit: 10 } }) }) ?? []) {
        const p = zPol(x.document); if (!p.oferta || p.odpowiedz || p.oferta === ostatnia || g.otwarte || w !== g) continue;
        ostatnia = p.oferta; const uid = x.document.name.split('/').pop(), odp = (t) => baza(`${wpis(g.kod, uid)}?updateMask.fieldPaths=odpowiedz`, { method: 'PATCH', body: pola({ odpowiedz: t }) });
        if (!p.oferta.startsWith(WERSJA)) { await odp('wersja'); continue; }
        g.pc?.close(); if (p.oferta.startsWith(WERSJA + ZAPAS)) { const pz = await laczeZapasowe(g, uid); if (!pz) return; await odp(WERSJA + ZAPAS); await czekajNaOtwarcie(g, pz, 15000); g.od = Date.now(); break; }
        const pc = lacze(g); await pc.setRemoteDescription({ type: 'offer', sdp: p.oferta.slice(WERSJA.length) }); await pc.setLocalDescription(await pc.createAnswer()); await adresy(pc); await odp(WERSJA + pc.localDescription.sdp);
        await czekajNaOtwarcie(g, pc, BEZPOSREDNIO);
        g.od = Date.now(); break;
      }
    } catch { /* chwilowy brak sieci albo zła oferta: następna próba za moment */ } else g.od = Date.now();
    await czekaj(Date.now() - g.od < 3e5 ? 3000 : 12000);
  }
}
export async function dolacz(kod) {
  await zaloguj(); if (!await baza('pokoje/' + kod)) throw new Blad('Nie ma gry o takim kodzie. Poproś o nowy.');
  const g = w = { kod, gospodarz: false }, adres = wpis(kod, konto.uid);
  try {
    const zapukaj = async (oferta) => {
      await baza(adres, { method: 'PATCH', body: pola({ oferta: WERSJA + oferta, odpowiedz: '' }) });
      let odp = ''; for (const od = Date.now(); w === g && !odp;) { if (Date.now() - od > 60000) throw new Blad('Gospodarz nie odpowiada. Sprawdź, czy ma otwartą grę i czy nikt inny już z nim nie gra.'); await czekaj(1500); odp = zPol(await baza(adres)).odpowiedz; }
      if (w === g && !odp.startsWith(WERSJA)) throw new Blad('Macie różne wersje gry. Odświeżcie obie strony (Ctrl+F5).'); return odp.slice(WERSJA.length);
    };
    if (typeof RTCPeerConnection !== 'undefined') {
      const pc = lacze(g); await pc.setLocalDescription(await pc.createOffer()); await adresy(pc); const odp = await zapukaj(pc.localDescription.sdp); if (w !== g) return;
      if (g.pc === pc) { await pc.setRemoteDescription({ type: 'answer', sdp: odp }); await czekajNaOtwarcie(g, pc, BEZPOSREDNIO); } if (w !== g || g.otwarte) return;
      g.pc?.close(); g.pc = g.kanal = null;
    }
    na.zapas(); await zapukaj(ZAPAS + Date.now()); if (w !== g) return;
    const pz = await laczeZapasowe(g, konto.uid); if (pz) await czekajNaOtwarcie(g, pz, 15000);
    if (w === g && !g.otwarte) throw new Blad('Nie udało się połączyć ani bezpośrednio, ani przez serwer. Spróbujcie jeszcze raz za chwilę.');
  } catch (b) { if (w === g) zakoncz(); throw b instanceof Blad ? b : new Blad('Nie udało się połączyć. Spróbuj jeszcze raz.');
  } finally { baza(adres, { method: 'DELETE' }).catch(() => { /* zniknie z pokojem */ }); } // wpis zawiera adresy sieciowe
}
export function zakoncz() {
  const g = w; if (!g) return; w = null; g.pc?.close();
  if (g.gospodarz) baza('pokoje/' + g.kod, { method: 'DELETE' }).then(() => localStorage.removeItem(KLUCZ)).catch(() => { /* skasuje go następna gra */ });
}
addEventListener('pagehide', () => w?.pc?.close());
