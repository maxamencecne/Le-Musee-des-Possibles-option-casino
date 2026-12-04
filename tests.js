"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");
var URL = require("url").URL;
var context = vm.createContext({});
var loadError = null;
var passed = 0;
var failed = 0;

try {
  ["data.js", "babelEngine.js", "conservateur.js"].forEach(function (fileName) {
    var filePath = path.join(__dirname, fileName);
    var source = fs.readFileSync(filePath, "utf8");
    vm.runInContext(source, context, { filename: fileName });
  });
} catch (error) {
  loadError = error;
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function ensureLoaded() {
  if (loadError) {
    throw loadError;
  }
}

function runTest(name, testFunction) {
  try {
    testFunction();
    passed += 1;
    console.log("OK - " + name);
  } catch (error) {
    failed += 1;
    console.error("ÉCHEC - " + name + " : " + error.message);
  }
}

runTest("Chargement des fichiers de données et des moteurs", function () {
  ensureLoaded();
  assert(context.MUSEE_DATA, "MUSEE_DATA est absent.");
  assert(context.MUSEE_HISTOIRES_HUMAINES, "MUSEE_HISTOIRES_HUMAINES est absent.");
  assert(context.MUSEE_PARCOURS, "MUSEE_PARCOURS est absent.");
  assert(context.BabelEngine, "BabelEngine est absent.");
  assert(context.Conservateur, "Conservateur est absent.");
});

runTest("Chaque fiche possède une histoire humaine", function () {
  ensureLoaded();
  var missing = context.MUSEE_DATA.filter(function (item) {
    return !context.MUSEE_HISTOIRES_HUMAINES[item.titre];
  });
  assert(missing.length === 0, "Récit manquant : " + missing.map(function (item) {
    return item.titre;
  }).join(", "));
});

runTest("Les titres des fiches sont uniques", function () {
  ensureLoaded();
  var seen = {};
  var duplicates = [];
  context.MUSEE_DATA.forEach(function (item) {
    if (Object.prototype.hasOwnProperty.call(seen, item.titre)) {
      duplicates.push(item.titre);
    }
    seen[item.titre] = true;
  });
  assert(duplicates.length === 0, "Titres dupliqués : " + duplicates.join(", "));
});

runTest("Les années sont comprises entre 2006 et 2046", function () {
  ensureLoaded();
  var invalid = context.MUSEE_DATA.filter(function (item) {
    return typeof item.annee !== "number" || item.annee < 2006 || item.annee > 2046;
  });
  assert(invalid.length === 0, "Années invalides : " + invalid.map(function (item) {
    return item.titre + " (" + item.annee + ")";
  }).join(", "));
});

runTest("Chaque fiche réelle possède une source HTTP(S)", function () {
  ensureLoaded();
  var invalid = [];
  context.MUSEE_DATA.forEach(function (item) {
    if (!item.estReelle) {
      return;
    }
    try {
      var source = new URL(item.source);
      if ((source.protocol !== "http:" && source.protocol !== "https:") || !source.hostname) {
        invalid.push(item.titre);
      }
    } catch (error) {
      invalid.push(item.titre);
    }
  });
  assert(invalid.length === 0, "Source HTTP(S) absente ou invalide : " + invalid.join(", "));
});

runTest("Chaque étape de parcours correspond à une fiche", function () {
  ensureLoaded();
  var titles = {};
  context.MUSEE_DATA.forEach(function (item) {
    titles[item.titre] = true;
  });
  var missing = [];
  context.MUSEE_PARCOURS.forEach(function (route) {
    route.etapes.forEach(function (title) {
      if (!Object.prototype.hasOwnProperty.call(titles, title)) {
        missing.push(route.titre + " : " + title);
      }
    });
  });
  assert(missing.length === 0, "Étapes inconnues : " + missing.join(", "));
});

runTest("La génération d'une salle est déterministe", function () {
  ensureLoaded();
  var first = context.BabelEngine.generateRoom("Aile-1/Salle-0x4F2A");
  var second = context.BabelEngine.generateRoom("Aile-1/Salle-0x4F2A");
  assert(JSON.stringify(first) === JSON.stringify(second), "Deux générations identiques diffèrent.");
});

runTest("La Salle Zéro ne contient que des fiches réelles et majeures", function () {
  ensureLoaded();
  var room = context.BabelEngine.generateRoom("Aile-0/Salle-0000");
  assert(room.salleZero, "La salle générée n'est pas identifiée comme Salle Zéro.");
  assert(room.expositions.length === 3, "La Salle Zéro doit contenir trois fiches.");
  var invalid = room.expositions.filter(function (item) {
    return !item.estReelle || !item.estMajeure;
  });
  assert(invalid.length === 0, "Fiches non réelles ou non majeures présentes.");
});

runTest("Douze déplacements entraînent la défaite", function () {
  ensureLoaded();
  var session = context.Conservateur.createSession("Aile-1/Salle-0x4F2A");
  var result;
  for (var i = 1; i <= 12; i += 1) {
    var address = "Aile-1/Salle-0x" + ("000" + i).slice(-4);
    result = session.enterRoom(address);
    if (i < 12) {
      assert(result.allowed, "La session s'est terminée avant le 12e déplacement.");
    }
  }
  assert(result && !result.allowed, "Le 12e déplacement aurait dû être refusé.");
  assert(session.getState().finished && session.getState().lost, "La session n'est pas en défaite.");
});

runTest("Entrer dans la Salle Zéro donne la victoire", function () {
  ensureLoaded();
  var session = context.Conservateur.createSession("Aile-1/Salle-0x4F2A");
  session.enterRoom("Aile-1/Salle-0x0001");
  var result = session.enterRoom("Aile-0/Salle-0000");
  var state = session.getState();
  assert(result.allowed, "L'entrée dans la Salle Zéro a été refusée.");
  assert(state.finished && state.won && !state.lost, "La session n'est pas en victoire.");
});

runTest("L'exposition éphémère est déterministe pour une même date", function () {
  ensureLoaded();
  var first = context.BabelEngine.getEphemeralExhibition("2026-12-04");
  var second = context.BabelEngine.getEphemeralExhibition("2026-12-04");
  assert(JSON.stringify(first) === JSON.stringify(second), "Deux appels avec la même date diffèrent.");
  assert(first.date === "2026-12-04", "La date renvoyée est incorrecte.");
});

runTest("L'exposition éphémère contient trois fiches distinctes, hors Salle Zéro", function () {
  ensureLoaded();
  var exhibition = context.BabelEngine.getEphemeralExhibition("2026-12-04");
  assert(typeof exhibition.theme === "string" && exhibition.theme.length > 0, "Thème absent.");
  assert(exhibition.expositions.length === 3, "L'exposition doit contenir trois fiches.");
  var titles = {};
  exhibition.expositions.forEach(function (item) {
    titles[item.titre] = true;
    assert(!(item.estReelle && item.estMajeure), "Fiche de la Salle Zéro présente : " + item.titre);
  });
  assert(Object.keys(titles).length === 3, "Les trois fiches ne sont pas distinctes.");
});

runTest("L'exposition éphémère change d'un jour à l'autre", function () {
  ensureLoaded();
  var seen = {};
  for (var day = 1; day <= 20; day += 1) {
    var date = "2026-12-" + ("0" + day).slice(-2);
    var exhibition = context.BabelEngine.getEphemeralExhibition(date);
    seen[exhibition.expositions.map(function (item) {
      return item.titre;
    }).join("|")] = true;
  }
  assert(Object.keys(seen).length >= 10, "Trop peu de variété entre les jours : " + Object.keys(seen).length + " combinaisons sur 20 jours.");
});

runTest("Une date invalide est refusée par l'exposition éphémère", function () {
  ensureLoaded();
  ["", "demain", "2026-13-01", "2026-02-30", "04/12/2026", "2026-1-5", null, 20261204].forEach(function (value) {
    var threw = false;
    try {
      context.BabelEngine.getEphemeralExhibition(value);
    } catch (error) {
      threw = true;
    }
    assert(threw, "La valeur " + JSON.stringify(value) + " aurait dû être refusée.");
  });
});

runTest("Les champs origine, catégorie et description sont valides", function () {
  ensureLoaded();
  var origins = { hasard: true, equipe: true, inventeur: true };
  var categories = { "Tech": true, "Médecine": true, "Climat": true, "Insolite/Lépine": true };
  var invalid = [];
  context.MUSEE_DATA.forEach(function (item) {
    if (item.origine !== undefined && !origins[item.origine]) {
      invalid.push(item.titre + " (origine « " + item.origine + " »)");
    }
    if (!categories[item.categorie]) {
      invalid.push(item.titre + " (catégorie « " + item.categorie + " »)");
    }
    if (typeof item.description !== "string" || item.description.length < 40) {
      invalid.push(item.titre + " (description trop courte)");
    }
  });
  assert(invalid.length === 0, "Fiches invalides : " + invalid.join(", "));
});

runTest("Les faux souvenirs et projections n'ont jamais de source", function () {
  ensureLoaded();
  var invalid = context.MUSEE_DATA.filter(function (item) {
    return !item.estReelle && item.source;
  }).map(function (item) {
    return item.titre;
  });
  assert(invalid.length === 0, "Source présente sur une fiche non réelle : " + invalid.join(", "));
});

runTest("Au moins dix hasards heureux réels et sourcés", function () {
  ensureLoaded();
  var lucky = context.MUSEE_DATA.filter(function (item) {
    return item.estReelle && item.origine === "hasard" && item.source;
  });
  assert(lucky.length >= 10, "Seulement " + lucky.length + " hasards heureux réels et sourcés.");
});

console.log("Résumé : " + passed + " OK, " + failed + " ÉCHEC");
process.exitCode = failed > 0 ? 1 : 0;
