import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyB4kjP1SPDmKpcJ13Pr_bZaZrBxEqmB_l0",
  authDomain: "tracker1001-e7edd.firebaseapp.com",
  projectId: "tracker1001-e7edd",
  storageBucket: "tracker1001-e7edd.firebasestorage.app",
  messagingSenderId: "912709643770",
  appId: "1:912709643770:web:a19d39930c2cbf7f0b8843"
});
const auth = getAuth(app);
const db = getFirestore(app);
const CLES = ["taches", "habitudes", "pomodoro-jour"];

const lire = () => JSON.stringify(Object.fromEntries(CLES.map(c => [c, JSON.parse(localStorage.getItem(c))])));
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Réunit deux listes en tenant compte des ajouts et des suppressions de chaque côté
function fusionListe(base, ici, ailleurs, nom, melanger) {
  const ranger = liste => new Map((liste || []).map(x => [nom(x), x]));
  const b = ranger(base), i = ranger(ici), a = ranger(ailleurs);
  const resultat = [];
  new Set([...i.keys(), ...a.keys()]).forEach(k => {
    if (i.has(k) && a.has(k)) resultat.push(melanger(b.get(k), i.get(k), a.get(k)));
    else if (!b.has(k)) resultat.push(i.has(k) ? i.get(k) : a.get(k));
  });
  return resultat;
}

function fusion(base, ici, ailleurs) {
  const choisir = (b, i, a) => pareil(i, b) ? a : i;
  const p = ici["pomodoro-jour"], q = ailleurs["pomodoro-jour"];
  let pomodoro = p || q;
  if (p && q) {
    if (p.date !== q.date) pomodoro = new Date(p.date) > new Date(q.date) ? p : q;
    else pomodoro = { date: p.date, secondes: Math.max(p.secondes, q.secondes), sessions: Math.max(p.sessions, q.sessions) };
  }
  return {
    taches: fusionListe(base.taches, ici.taches, ailleurs.taches, t => t.texte, choisir),
    habitudes: fusionListe(base.habitudes, ici.habitudes, ailleurs.habitudes, h => h.nom,
      (b, i, a) => ({ nom: i.nom, depuis: i.depuis < a.depuis ? i.depuis : a.depuis,
        jours: fusionListe(b && b.jours, i.jours, a.jours, j => j, (x, y) => y) })),
    "pomodoro-jour": pomodoro
  };
}

const bouton = document.createElement("button");
bouton.style.cssText = "display:block;margin:30px auto;font-size:13px;text-decoration:underline";
bouton.textContent = "Se connecter pour synchroniser";
document.body.append(bouton);

bouton.onclick = () => {
  if (auth.currentUser) signOut(auth);
  else signInWithPopup(auth, new GoogleAuthProvider())
    .catch(e => alert("Connexion impossible : " + e.code));
};

let arreter = null;

onAuthStateChanged(auth, user => {
  if (arreter) arreter();
  arreter = null;
  bouton.textContent = user ? "Synchronisé (" + user.email + ") · Se déconnecter" : "Se connecter pour synchroniser";
  if (!user) return;

  const fiche = doc(db, "users", user.uid);
  const cleBase = "sync-" + user.uid;   // dernier état connu en ligne
  let enCours = null;
  let pret = false;

  function envoyer(texte) {
    if (texte === enCours) return;
    enCours = texte;
    setDoc(fiche, { data: texte })
      .then(() => localStorage.setItem(cleBase, texte))
      .catch(e => { bouton.textContent = "Erreur de synchronisation : " + e.code; });
  }

  const ecoute = onSnapshot(fiche, { includeMetadataChanges: true }, snap => {
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    pret = true;
    if (!snap.exists()) { envoyer(lire()); return; }

    const distant = snap.data().data;
    const local = lire();
    const base = localStorage.getItem(cleBase);
    localStorage.setItem(cleBase, distant);
    if (local === distant || distant === enCours) return;

    const resultat = local === base ? JSON.parse(distant)
      : fusion(JSON.parse(base || "{}"), JSON.parse(local), JSON.parse(distant));
    const texte = JSON.stringify(resultat);

    if (texte !== local) {
      CLES.forEach(c => { if (resultat[c]) localStorage.setItem(c, JSON.stringify(resultat[c])); });
      location.reload();
    } else envoyer(texte);
  });

  // Vérifie chaque seconde si quelque chose a changé sur cet appareil
  const minuterie = setInterval(() => {
    const local = lire();
    if (pret && local !== localStorage.getItem(cleBase)) envoyer(local);
  }, 1000);

  arreter = () => { ecoute(); clearInterval(minuterie); };
});
