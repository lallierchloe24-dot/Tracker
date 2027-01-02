function jourTexte(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function regleDe(t) {
  return t.regle || (t.repete ? { n: t.repete, u: "j" } : null);
}
function lundiDe(d) {
  const l = new Date(d);
  l.setDate(l.getDate() - (l.getDay() + 6) % 7);
  return l;
}
// Date de la prochaine répétition après le jour j
function suivante(j, r) {
  const d = new Date(j + "T12:00");
  if (r.u === "m") {
    const p = new Date(d.getFullYear(), d.getMonth() + r.n, 1, 12);
    const fin = new Date(p.getFullYear(), p.getMonth() + 1, 0).getDate();
    p.setDate(Math.min(r.jourMois || d.getDate(), fin));
    return jourTexte(p);
  }
  if (r.u === "s" && r.jours && r.jours.length) {
    const debut = lundiDe(d);
    do {
      d.setDate(d.getDate() + 1);
    } while (!r.jours.includes(d.getDay()) || Math.round((lundiDe(d) - debut) / 604800000) % r.n);
    return jourTexte(d);
  }
  d.setDate(d.getDate() + r.n * (r.u === "s" ? 7 : 1));
  return jourTexte(d);
}

function creerSuites() {
  const aujourdhui = jourTexte(new Date());
  taches.slice().forEach(t => {
    const r = regleDe(t), jour = t.jour || aujourdhui;
    if (!r || t.suite || !(t.fait || jour < aujourdhui)) return;
    let p = suivante(jour, r);
    while (p < aujourdhui || (t.fait && p === aujourdhui)) p = suivante(p, r);
    t.suite = true;
    if (!taches.some(x => x.texte === t.texte && x.jour === p)) {
      taches.push({ texte: t.texte, fait: false, jour: p, regle: r,
        sous: (t.sous || []).map(s => ({ texte: s.texte, fait: false })) });
    }
  });
}

function ouvrirMenu(t, apres, suppr) {
  apres = apres || changer;
  suppr = suppr || (() => supprimer(t));
  const style = "display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:12px;font-size:16px;border-radius:10px;border:1px solid #666;background:#2a2a2d;color:#fff";
  const p = document.createElement("dialog");
  p.style.cssText = "width:100%;max-width:600px;margin:auto auto 0;box-sizing:border-box;background:#2a2a2d;color:#eee;border:1px solid #888;border-radius:16px 16px 0 0;padding:18px";
  p.innerHTML = 'Nom de la tâche<input class="nom"><p>Répéter</p>' +
    '<select><option value="0">Jamais</option><option value="j">Chaque jour</option><option value="s">Chaque semaine</option>' +
    '<option value="m">Chaque mois</option><option value="perso">Personnalisé…</option></select>' +
    '<div class="perso"><p>Tous les</p><input class="n" type="number" min="1" value="1">' +
    '<select class="u"><option value="j">jours</option><option value="s">semaines</option><option value="m">mois</option></select>' +
    '<div class="jours" style="display:flex;gap:4px;margin-top:8px"></div></div>';
  p.querySelectorAll(".nom, select, .n").forEach(e => e.style.cssText = style);
  document.body.append(p);
  p.onclose = () => p.remove();

  const r = regleDe(t);
  const nom = p.querySelector(".nom"), mode = p.querySelector("select"), perso = p.querySelector(".perso");
  const n = p.querySelector(".n"), unite = p.querySelector(".u"), zoneJours = p.querySelector(".jours");
  nom.value = t.texte;
  const choisis = new Set(r && r.jours || []);
  [1, 2, 3, 4, 5, 6, 0].forEach(num => {
    const b = document.createElement("button");
    b.textContent = "DLMMJVS"[num];
    const colorer = () => b.style.cssText = "flex:1;padding:10px 0;border-radius:10px;border:1px solid #666;" +
      (choisis.has(num) ? "background:#fff;color:#222" : "background:none;color:#fff");
    b.onclick = () => { choisis.has(num) ? choisis.delete(num) : choisis.add(num); colorer(); };
    colorer();
    zoneJours.append(b);
  });
  if (r) {
    mode.value = r.n === 1 && !(r.jours && r.jours.length) ? r.u : r.n === 7 && r.u === "j" ? "s" : "perso";
    n.value = r.n;
    unite.value = r.u;
  }
  const montrer = () => {
    perso.hidden = mode.value !== "perso";
    zoneJours.style.display = unite.value === "s" ? "flex" : "none";
  };
  mode.onchange = unite.onchange = montrer;
  montrer();

  function action(texte, faire) {
    const b = document.createElement("button");
    b.textContent = texte;
    b.style.cssText = style;
    b.onclick = faire;
    p.append(b);
  }
  action("+ Ajouter une sous-tâche", () => {
    const s = prompt("Nom de la sous-tâche :");
    if (!s || !s.trim()) return;
    (t.sous = t.sous || []).push({ texte: s.trim(), fait: false });
    t.fait = false;
    t.ouvert = true;
    p.close();
    apres();
  });
  action("Supprimer la tâche", () => {
    if (!confirm("Supprimer cette tâche ?")) return;
    p.close();
    suppr();
  });
  action("Enregistrer", () => {
    let regle = null;
    if (mode.value === "perso") {
      regle = { n: Math.max(1, parseInt(n.value, 10) || 1), u: unite.value };
      if (regle.u === "s") regle.jours = [...choisis];
    } else if (mode.value !== "0") regle = { n: 1, u: mode.value };
    if (regle && regle.u === "m") regle.jourMois = new Date((t.jour || jourTexte(new Date())) + "T12:00").getDate();
    t.texte = nom.value.trim() || t.texte;
    if (JSON.stringify(regle) !== JSON.stringify(r)) {
      t.regle = regle;
      t.repete = 0;
      t.suite = false;
    }
    p.close();
    apres();
  });
  action("Annuler", () => p.close());
  p.showModal();
}

// Sur l'accueil : ajoute ↻ aux tâches répétées
if (typeof tachesDuJour !== "undefined") {
  const avant = afficher;
  afficher = function () {
    avant();
    tachesDuJour().forEach((t, i) => {
      if (t.regle) $("liste-taches").children[i].querySelector(".texte").textContent += " ↻";
    });
  };
  afficher();
}
