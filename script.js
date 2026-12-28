let taches = JSON.parse(localStorage.getItem("taches")) || [];
let habitudes = JSON.parse(localStorage.getItem("habitudes")) || [];

function sauvegarder() {
  localStorage.setItem("taches", JSON.stringify(taches));
  localStorage.setItem("habitudes", JSON.stringify(habitudes));
}

// Donne la date d'il y a n jours, par exemple "2026-12-26"
function date(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const jour = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mois + "-" + jour;
}

// Nombre de jours d'affilée
function serie(h) {
  let n = h.jours.includes(date(0)) ? 0 : 1;
  let total = 0;
  while (h.jours.includes(date(n))) { total++; n++; }
  return total;
}

function pourcentage(faites, total) {
  return total ? Math.round(faites / total * 100) : 0;
}

function creerBouton(label, classe, auClic) {
  const bouton = document.createElement("button");
  bouton.textContent = label;
  bouton.className = classe;
  bouton.onclick = auClic;
  return bouton;
}

// Fabrique une case à cocher + un texte + un bouton ×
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

// Fabrique une carte déplaçable (tâche ou habitude)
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

// Une tâche est cochée quand toutes ses sous-tâches le sont
function majTache(t) {
  if (t.sous.length === 0) return;
  t.fait = t.sous.every(s => s.fait);
  t.faitLe = date(0);
}

function ajouterSousTaches(li, t) {
  const ajout = creerBouton("", "ajout-sous", function () {
    const nom = prompt("Nom de la sous-tâche :");
    if (!nom || !nom.trim()) return;
    t.sous.push({ texte: nom.trim(), fait: false });
    t.ouvert = true;
    majTache(t);
    changer();
  });
  ajout.innerHTML = '+ <span class="long">Ajouter une </span>sous-tâche';
  const ligneTache = li.querySelector(".ligne");
  ligneTache.insertBefore(ajout, ligneTache.lastChild);

  if (t.sous.length) {
    const faites = t.sous.filter(s => s.fait).length;
    const fleche = t.ouvert ? "▾ " : "▸ ";
    li.append(creerBouton(
      fleche + faites + "/" + t.sous.length + " (" + pourcentage(faites, t.sous.length) + "%)",
      "compteur",
      function () { t.ouvert = !t.ouvert; changer(); }
    ));
  }

  if (!t.ouvert) return;
  t.sous.forEach(function (s, j) {
    const ligne = creerContenu(
      s.texte,
      s.fait,
      function () { s.fait = !s.fait; majTache(t); changer(); },
      function () { t.sous.splice(j, 1); majTache(t); changer(); }
    );
    ligne.classList.add("sous");
    li.append(ligne);
  });
}

function changer() {
  sauvegarder();
  afficher();
}

function afficher() {
  // Les tâches cochées les jours précédents disparaissent
  taches.forEach(t => { if (t.fait && !t.faitLe) t.faitLe = date(0); });
  taches = taches.filter(t => !t.fait || t.faitLe === date(0));
  sauvegarder();

  document.getElementById("date").textContent = new Date().toLocaleDateString("fr-FR",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const listeH = document.getElementById("liste-habitudes");
  const listeT = document.getElementById("liste-taches");
  listeH.innerHTML = "";
  listeT.innerHTML = "";

  taches.forEach(function (t, i) {
    if (!t.sous) t.sous = [];
    const li = creerLigne(
      t.texte,
      t.fait,
      function () {
        t.fait = !t.fait;
        t.faitLe = date(0);
        t.sous.forEach(s => s.fait = t.fait);
        changer();
      },
      function () { taches.splice(i, 1); changer(); }
    );
    ajouterSousTaches(li, t);
    listeT.append(li);
  });

  habitudes.forEach(function (h, i) {
    const fait = h.jours.includes(date(0));
    listeH.append(creerLigne(
      h.nom + "  🔥 " + serie(h),
      fait,
      function () {
        if (fait) h.jours = h.jours.filter(j => j !== date(0));
        else h.jours.push(date(0));
        changer();
      },
      function () { habitudes.splice(i, 1); changer(); }
    ));
  });

  document.getElementById("pourcent").textContent =
    pourcentage(taches.filter(t => t.fait).length, taches.length) + "%";
  document.getElementById("pourcent-habitudes").textContent =
    pourcentage(habitudes.filter(h => h.jours.includes(date(0))).length, habitudes.length) + "%";

  afficherGraphique();
}

function afficherGraphique() {
  let dessin = "";
  let points = [];
  let somme = 0;
  let nbJours = 0;

  [0, 50, 100].forEach(function (v) {
    const y = 120 - v;
    dessin += '<line x1="28" x2="310" y1="' + y + '" y2="' + y + '" stroke="#555"/>';
    dessin += '<text x="0" y="' + (y + 3) + '">' + v + '</text>';
  });

  for (let i = 0; i < 7; i++) {
    const jour = date(6 - i);
    const existantes = habitudes.filter(h => h.depuis <= jour);
    const p = pourcentage(existantes.filter(h => h.jours.includes(jour)).length, existantes.length);
    if (existantes.length) { somme += p; nbJours++; }

    const x = 36 + i * 44;
    const y = 120 - p;
    points.push(x + "," + y);
    dessin += '<circle cx="' + x + '" cy="' + y + '" r="4" fill="#fff"/>';
    dessin += '<text text-anchor="middle" x="' + x + '" y="140">' + jour.slice(8) + "/" + jour.slice(5, 7) + '</text>';
  }

  dessin += '<polyline points="' + points.join(" ") + '" fill="none" stroke="#fff" stroke-width="2"/>';

  document.getElementById("graphique").innerHTML = '<svg viewBox="0 -6 320 156">' + dessin + '</svg>';
  document.getElementById("moyenne").textContent =
    "Moyenne : " + (nbJours ? Math.round(somme / nbJours) : 0) + "%";
}

function brancherFormulaire(id, ajouter) {
  const form = document.getElementById(id);
  form.onsubmit = function (e) {
    e.preventDefault();
    const champ = form.querySelector("input");
    const valeur = champ.value.trim();
    if (!valeur) return;
    ajouter(valeur);
    champ.value = "";
    changer();
  };
}

brancherFormulaire("form-habitude", v => habitudes.push({ nom: v, depuis: date(0), jours: [] }));
brancherFormulaire("form-tache", v => taches.push({ texte: v, fait: false, sous: [] }));

function glisser(id, tableau) {
  new Sortable(document.getElementById(id), {
    handle: ".poignee",
    animation: 150,
    onEnd: function (e) {
      const liste = tableau();
      const [deplace] = liste.splice(e.oldIndex, 1);
      liste.splice(e.newIndex, 0, deplace);
      changer();
    }
  });
}

glisser("liste-habitudes", () => habitudes);
glisser("liste-taches", () => taches);

afficher();
// Graphique des tâches sur 7 jours
(function () {
  if (document.getElementById("graph-t")) return; // déjà présent

  const bloc = document.createElement("section");
  bloc.style.marginBottom = "30px";
  document.getElementById("form-tache").after(bloc);

  function dessiner() {
    const stats = JSON.parse(localStorage.getItem("stats-taches")) || {};
    if (document.getElementById("liste-taches").children.length) {
      stats[date(0)] = parseInt(document.getElementById("pourcent").textContent);
    } else delete stats[date(0)];
    localStorage.setItem("stats-taches", JSON.stringify(stats));

    let barres = "", somme = 0, nb = 0;
    for (let i = 0; i < 7; i++) {
      const j = date(6 - i);
      const p = stats[j] || 0;
      if (j in stats) { somme += p; nb++; }
      const x = 10 + i * 44;
      barres += '<rect x="' + x + '" y="' + (115 - p) + '" width="30" height="' + p + '" rx="4" fill="#eee"/>' +
        '<g fill="#aaa" font-size="10" text-anchor="middle">' +
        '<text x="' + (x + 15) + '" y="' + (110 - p) + '">' + p + '%</text>' +
        '<text x="' + (x + 15) + '" y="130">' + j.slice(8) + '/' + j.slice(5, 7) + '</text></g>';
    }
    bloc.innerHTML = '<header><h2>Tâches : 7 jours</h2><span>Moyenne : ' +
      (nb ? Math.round(somme / nb) : 0) + '%</span></header>' +
      '<svg viewBox="0 0 320 135" style="width:100%">' + barres + '</svg>';
  }

  new MutationObserver(dessiner).observe(document.getElementById("pourcent"), { childList: true });
  dessiner();
})();
