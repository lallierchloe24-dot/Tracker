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

  ligne.append(coche, texte, creerBouton("×", auSuppr));
  return ligne;
}

function creerBouton(label, auClic) {
  const bouton = document.createElement("button");
  bouton.textContent = label;
  bouton.onclick = auClic;
  return bouton;
}

// Fabrique une ligne déplaçable (tâche ou habitude)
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
  const actions = document.createElement("div");
  actions.className = "actions";

  if (t.sous.length) {
    const faites = t.sous.filter(s => s.fait).length;
    const pourcentage = Math.round(faites / t.sous.length * 100);
    const fleche = t.ouvert ? "▾ " : "▸ ";
    actions.append(creerBouton(
      fleche + faites + "/" + t.sous.length + " (" + pourcentage + "%)",
      function () { t.ouvert = !t.ouvert; changer(); }
    ));
  }

  actions.append(creerBouton("+ Ajouter une sous-tâche", function () {
    const nom = prompt("Nom de la sous-tâche :");
    if (!nom || !nom.trim()) return;
    t.sous.push({ texte: nom.trim(), fait: false });
    t.ouvert = true;
    majTache(t);
    changer();
  }));
  li.append(actions);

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

  const faites = taches.filter(t => t.fait).length;
  document.getElementById("pourcent").textContent =
    (taches.length ? Math.round(faites / taches.length * 100) : 0) + "%";

  afficherGraphique();
}

function afficherGraphique() {
  let dessin = "";
  let points = [];
  let somme = 0;
  let nbJours = 0;

  [0, 50, 100].forEach(function (v) {
    const y = 120 - v;
    dessin += '<line x1="28" x2="310" y1="' + y + '" y2="' + y + '" stroke="#444"/>';
    dessin += '<text x="0" y="' + (y + 3) + '">' + v + '</text>';
  });

  for (let i = 0; i < 7; i++) {
    const jour = date(6 - i);
    const existantes = habitudes.filter(h => h.depuis <= jour);
    const faites = existantes.filter(h => h.jours.includes(jour)).length;
    const p = existantes.length ? Math.round(faites / existantes.length * 100) : 0;
    if (existantes.length) { somme += p; nbJours++; }

    const x = 36 + i * 44;
    const y = 120 - p;
    points.push(x + "," + y);
    dessin += '<circle cx="' + x + '" cy="' + y + '" r="4" fill="#eee"/>';
    dessin += '<text text-anchor="middle" x="' + x + '" y="140">' + jour.slice(8) + "/" + jour.slice(5, 7) + '</text>';
  }

  dessin += '<polyline points="' + points.join(" ") + '" fill="none" stroke="#eee" stroke-width="2"/>';

  document.getElementById("graphique").innerHTML = '<svg viewBox="0 0 320 150">' + dessin + '</svg>';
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
