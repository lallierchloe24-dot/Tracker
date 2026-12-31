let taches = JSON.parse(localStorage.getItem("taches")) || [];
let habitudes = JSON.parse(localStorage.getItem("habitudes")) || [];
const $ = id => document.getElementById(id);

function sauvegarder() {
  localStorage.setItem("taches", JSON.stringify(taches));
  localStorage.setItem("habitudes", JSON.stringify(habitudes));
}

// Date d'il y a n jours (n négatif = jours suivants)
function date(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

const lejour = (j, options) => new Date(j + "T12:00").toLocaleDateString("fr-FR", options);
const pourcentage = (faites, total) => total ? Math.round(faites / total * 100) : 0;
const tachesDuJour = () => taches.filter(t => t.fait ? t.faitLe === date(0) : !t.jour || t.jour === date(0));
const enRetard = () => taches.filter(t => !t.fait && t.jour && t.jour < date(0));

function serie(h) {
  let n = h.jours.includes(date(0)) ? 0 : 1;
  let total = 0;
  while (h.jours.includes(date(n))) { total++; n++; }
  return total;
}

function creerBouton(label, classe, auClic) {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = classe;
  b.onclick = auClic;
  return b;
}

function creerContenu(nom, fait, auClic, auSuppr) {
  const ligne = document.createElement("div");
  ligne.className = fait ? "ligne fait" : "ligne";
  const coche = document.createElement("input");
  coche.type = "checkbox";
  coche.checked = fait;
  coche.onchange = auClic;
  const texte = document.createElement("span");
  texte.className = "texte";
  texte.textContent = nom;
  ligne.append(coche, texte, creerBouton("×", "croix", auSuppr));
  return ligne;
}

function creerLigne(nom, fait, auClic, auSuppr) {
  const li = document.createElement("li");
  const ligne = creerContenu(nom, fait, auClic, auSuppr);
  const poignee = document.createElement("span");
  poignee.className = "poignee";
  poignee.textContent = "⠿";
  ligne.prepend(poignee);
  li.append(ligne);
  return li;
}

function cocher(t) {
  t.fait = !t.fait;
  t.faitLe = date(0);
  (t.sous || []).forEach(s => s.fait = t.fait);
  changer();
}

function supprimer(t) {
  taches.splice(taches.indexOf(t), 1);
  changer();
}

function majTache(t) {
  if (t.sous.length === 0) return;
  t.fait = t.sous.every(s => s.fait);
  t.faitLe = date(0);
}

function ajouterSousTaches(li, t) {
  const ajout = creerBouton("+ sous-tâche", "ajout-sous", function () {
    const nom = prompt("Nom de la sous-tâche :");
    if (!nom || !nom.trim()) return;
    t.sous.push({ texte: nom.trim(), fait: false });
    t.ouvert = true;
    majTache(t);
    changer();
  });
  const ligne = li.querySelector(".ligne");
  ligne.insertBefore(ajout, ligne.lastChild);

  if (t.sous.length) {
    const faites = t.sous.filter(s => s.fait).length;
    li.append(creerBouton((t.ouvert ? "▾ " : "▸ ") + faites + "/" + t.sous.length, "compteur",
      () => { t.ouvert = !t.ouvert; changer(); }));
  }

  if (!t.ouvert) return;
  t.sous.forEach(function (s, j) {
    const l = creerContenu(s.texte, s.fait,
      () => { s.fait = !s.fait; majTache(t); changer(); },
      () => { t.sous.splice(j, 1); majTache(t); changer(); });
    l.classList.add("sous");
    li.append(l);
  });
}

function changer() {
  sauvegarder();
  afficher();
}

function afficherRetards() {
  const liste = $("liste-retards");
  liste.innerHTML = "";
  const retards = enRetard();
  $("bloc-retards").hidden = !retards.length;
  retards.forEach(t => {
    const li = document.createElement("li");
    const ligne = creerContenu(t.texte + " · " + lejour(t.jour, { day: "numeric", month: "short" }),
      false, () => cocher(t), () => supprimer(t));
    ligne.insertBefore(creerBouton("→ Aujourd’hui", "ajout-sous", () => { t.jour = date(0); changer(); }), ligne.lastChild);
    li.append(ligne);
    liste.append(li);
  });
}

function afficherPlanif() {
  const zone = $("planif");
  const ouverts = [...zone.querySelectorAll("details[open]")].map(d => d.dataset.j);
  zone.innerHTML = "";
  for (let i = 1; i <= 7; i++) {
    const j = date(-i);
    const prevues = taches.filter(t => t.jour === j);
    const bloc = document.createElement("details");
    bloc.dataset.j = j;
    bloc.open = ouverts.includes(j);
    bloc.innerHTML = '<summary></summary><ul></ul><form><input type="text" placeholder="Ajouter une tâche..."><button class="plus">+</button></form>';
    bloc.querySelector("summary").textContent = lejour(j, { weekday: "long", day: "numeric", month: "long" }) + " (" + prevues.length + ")";
    prevues.forEach(t => {
      const li = document.createElement("li");
      const ligne = creerContenu(t.texte, t.fait, () => cocher(t), () => supprimer(t));
      li.append(ligne);
      bloc.querySelector("ul").append(li);
    });
    bloc.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const nom = e.target.querySelector("input").value.trim();
      if (!nom) return;
      taches.push({ texte: nom, fait: false, sous: [], jour: j });
      changer();
    };
    zone.append(bloc);
  }
}

function graphique(cle, bilan) {
  let dessin = "", somme = 0, nb = 0;
  for (let i = 0; i < 7; i++) {
    const j = date(6 - i);
    const [faites, total] = bilan(j);
    const p = pourcentage(faites, total);
    if (total) { somme += p; nb++; }
    const x = 10 + i * 44;
    dessin += '<rect x="' + x + '" y="' + (115 - p) + '" width="30" height="' + p + '" rx="4" fill="#eee"/>' +
      '<text x="' + (x + 15) + '" y="' + (110 - p) + '">' + p + '%</text>' +
      '<text x="' + (x + 15) + '" y="130">' + j.slice(8) + "/" + j.slice(5, 7) + '</text>';
  }
  $("graph-" + cle).innerHTML = '<svg viewBox="0 0 320 135">' + dessin + '</svg>';
  $("moy-" + cle).textContent = "Moyenne : " + (nb ? Math.round(somme / nb) : 0) + "%";
}

function afficher() {
    taches.forEach(t => { if (t.fait && !t.faitLe) t.faitLe = date(0); if (!t.fait && !t.jour) t.jour = date(0); if (!t.sous) t.sous = []; });
  sauvegarder();
  $("date").textContent = lejour(date(0), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("liste-taches").innerHTML = "";
  $("liste-habitudes").innerHTML = "";

  const duJour = tachesDuJour();
  duJour.forEach(t => {
    const li = creerLigne(t.texte, t.fait, () => cocher(t), () => supprimer(t));
    ajouterSousTaches(li, t);
    $("liste-taches").append(li);
  });

  habitudes.forEach((h, i) => {
    const fait = h.jours.includes(date(0));
    $("liste-habitudes").append(creerLigne(h.nom + "  🔥 " + serie(h), fait,
      () => {
        if (fait) h.jours = h.jours.filter(j => j !== date(0));
        else h.jours.push(date(0));
        changer();
      },
      () => {
        if (!confirm("Supprimer « " + h.nom + " » et son historique ?")) return;
        habitudes.splice(i, 1);
        changer();
      }));
  });

  $("pourcent").textContent = pourcentage(duJour.filter(t => t.fait).length, duJour.length) + "%";
  $("pourcent-habitudes").textContent = pourcentage(habitudes.filter(h => h.jours.includes(date(0))).length, habitudes.length) + "%";

  graphique("t", j => {
    const l = taches.filter(t => (t.fait && t.faitLe === j) || t.jour === j);
    return [l.filter(t => t.fait && t.faitLe === j).length, l.length];
  });
  graphique("h", j => {
    const l = habitudes.filter(h => h.depuis <= j);
    return [l.filter(h => h.jours.includes(j)).length, l.length];
  });
  afficherRetards();
  afficherPlanif();
}

function brancherFormulaire(id, ajouter) {
  $(id).onsubmit = e => {
    e.preventDefault();
    const champ = e.target.querySelector("input");
    const valeur = champ.value.trim();
    if (!valeur) return;
    ajouter(valeur);
    champ.value = "";
    changer();
  };
}

brancherFormulaire("form-habitude", v => habitudes.push({ nom: v, depuis: date(0), jours: [] }));
brancherFormulaire("form-tache", v => taches.push({ texte: v, fait: false, sous: [], jour: date(0) }));

function glisser(id, tableau, visibles) {
  new Sortable($(id), {
    handle: ".poignee",
    animation: 150,
    onEnd: e => {
      const liste = tableau(), vus = visibles();
      const deplace = vus[e.oldIndex], arrivee = liste.indexOf(vus[e.newIndex]);
      liste.splice(liste.indexOf(deplace), 1);
      liste.splice(arrivee, 0, deplace);
      changer();
    }
  });
}

glisser("liste-habitudes", () => habitudes, () => habitudes);
glisser("liste-taches", () => taches, tachesDuJour);
afficher();

let jourAffiche = date(0);
document.addEventListener("visibilitychange", () => {
  if (date(0) !== jourAffiche) { jourAffiche = date(0); afficher(); }
});
// Historique : cocher les habitudes des 7 derniers jours
const historique = document.createElement("div");
historique.innerHTML = "<h1>Historique</h1><div></div>";
$("planif").after(historique);

function afficherHistorique() {
  const zone = historique.lastChild;
  const ouverts = [...zone.querySelectorAll("details[open]")].map(d => d.dataset.j);
  zone.innerHTML = "";

  for (let i = 1; i <= 7; i++) {
    const j = date(i);
    const faites = habitudes.filter(h => h.jours.includes(j)).length;
    const bloc = document.createElement("details");
    bloc.dataset.j = j;
    bloc.open = ouverts.includes(j);
    bloc.innerHTML = "<summary></summary><ul></ul>";
    bloc.firstChild.textContent = lejour(j, { weekday: "long", day: "numeric", month: "long" }) +
      " (" + faites + "/" + habitudes.length + ")";

    habitudes.forEach(h => {
      const fait = h.jours.includes(j);
      const li = document.createElement("li");
      const ligne = creerContenu(h.nom, fait, () => {
        if (fait) h.jours = h.jours.filter(x => x !== j);
        else {
          h.jours.push(j);
          if (j < h.depuis) h.depuis = j;
        }
        changer();
      });
      ligne.lastChild.remove(); // pas de bouton × ici
      li.append(ligne);
      bloc.lastChild.append(li);
    });
    zone.append(bloc);
  }
}

const afficherAvant = afficher;
afficher = function () {
  afficherAvant();
  afficherHistorique();
};
afficherHistorique();
// Modifier une tâche et tâches récurrentes
(function () {
  const afficherPrecedent = afficher;

  function ajouterJours(j, n) {
    const d = new Date(j + "T12:00");
    d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // Modifier une tâche et tâches récurrentes
(function () {
  const afficherPrecedent = afficher;
  const panneau = document.createElement("dialog");
  panneau.style.cssText = "width:100%;max-width:600px;margin:auto auto 0;box-sizing:border-box;background:#2a2a2d;color:#eee;border:1px solid #888;border-radius:16px 16px 0 0;padding:18px";
  document.body.append(panneau);
  const style = "display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:13px;font-size:16px;border-radius:10px;border:1px solid #666;background:none;color:#fff";

  function ajouterJours(j, n) {
    const d = new Date(j + "T12:00");
    d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function creerSuites() {
    const aujourdhui = date(0);
    taches.slice().forEach(t => {
      const jour = t.jour || aujourdhui;
      if (!t.repete || t.suite || !(t.fait || jour < aujourdhui)) return;
      let prochain = ajouterJours(jour, t.repete);
      while (prochain < aujourdhui || (t.fait && prochain === aujourdhui)) prochain = ajouterJours(prochain, t.repete);
      t.suite = true;
      if (!taches.some(x => x.texte === t.texte && x.jour === prochain)) {
        taches.push({ texte: t.texte, fait: false, jour: prochain, repete: t.repete,
          sous: (t.sous || []).map(s => ({ texte: s.texte, fait: false })) });
      }
    });
    sauvegarder();
  }

  function ouvrirMenu(t) {
    let repete = t.repete || 0;
    panneau.innerHTML = "Nom de la tâche<input><p>Répéter</p><div style='display:flex;gap:6px'></div>";
    const champ = panneau.querySelector("input");
    champ.value = t.texte;
    champ.style.cssText = style;

    const choix = [[0, "Jamais"], [1, "Chaque jour"], [7, "Chaque semaine"]];
    if (![0, 1, 7].includes(repete)) choix.push([repete, "Tous les " + repete + " j"]);
    const boutons = choix.map(([n, nom]) => {
      const b = creerBouton(nom, "", () => { repete = n; colorer(); });
      b.style.cssText = style + ";flex:1;font-size:13px;padding:11px 4px";
      panneau.querySelector("div").append(b);
      return [n, b];
    });
    function colorer() {
      boutons.forEach(([n, b]) => {
        b.style.background = n === repete ? "#fff" : "none";
        b.style.color = n === repete ? "#222" : "#fff";
      });
    }
    colorer();

    function action(nom, faire) {
      const b = creerBouton(nom, "", faire);
      b.style.cssText = style;
      panneau.append(b);
      return b;
    }
    action("+ Ajouter une sous-tâche", () => {
      const nom = prompt("Nom de la sous-tâche :");
      if (!nom || !nom.trim()) return;
      t.sous.push({ texte: nom.trim(), fait: false });
      t.ouvert = true;
      majTache(t);
      panneau.close();
      changer();
    });
    action("Supprimer la tâche", () => {
      if (!confirm("Supprimer cette tâche ?")) return;
      panneau.close();
      supprimer(t);
    });
    const ok = action("Enregistrer", () => {
      t.texte = champ.value.trim() || t.texte;
      if (repete !== (t.repete || 0)) { t.repete = repete; t.suite = false; }
      panneau.close();
      changer();
    });
    ok.style.background = "#fff";
    ok.style.color = "#222";
    action("Annuler", () => panneau.close());
    panneau.showModal();
  }

  afficher = function () {
    creerSuites();
    afficherPrecedent();
    const lignes = $("liste-taches").children;
    tachesDuJour().forEach((t, i) => {
      const ligne = lignes[i].querySelector(".ligne");
      ligne.querySelector(".ajout-sous").remove();
      ligne.lastChild.remove();
      if (t.repete) ligne.querySelector(".texte").textContent += " ↻";
      const menu = creerBouton("⋮", "croix", () => ouvrirMenu(t));
      menu.style.padding = "4px 14px";
      menu.setAttribute("aria-label", "Options");
      ligne.append(menu);
    });
  };

  afficher();
})();
