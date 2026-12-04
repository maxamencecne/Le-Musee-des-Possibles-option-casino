(function (root) {
  "use strict";

  var DIRECTIONS = [
    { nom: "est", dq: 1, dr: 0 },
    { nom: "nord-est", dq: 1, dr: -1 },
    { nom: "nord-ouest", dq: 0, dr: -1 },
    { nom: "ouest", dq: -1, dr: 0 },
    { nom: "sud-ouest", dq: -1, dr: 1 },
    { nom: "sud-est", dq: 0, dr: 1 }
  ];

  var THEMES = [
    "Une salle où l'humanité apprend à soigner",
    "Un atelier consacré aux énergies du futur",
    "Une galerie de hasards devenus découvertes",
    "Un observatoire des machines et des idées",
    "Une serre où la science répare le vivant",
    "Une vitrine des objets qui ont changé le quotidien",
    "Une salle où le climat reprend son souffle",
    "Un cabinet de curiosités venu d'autres futurs"
  ];

  function hashString(text) {
    var hash = 2166136261;
    for (var i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function mulberry32(seed) {
    return function () {
      var value = (seed += 0x6D2B79F5);
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function parseAddress(address) {
    var match = /^(.+\/)Salle-(?:0x)?([0-9a-f]{4})$/i.exec(address);
    if (!match) {
      throw new TypeError("Adresse invalide. Format attendu : Aile-1/Salle-0x4F2A.");
    }

    var encoded = parseInt(match[2], 16);
    return {
      prefix: match[1],
      q: (encoded >>> 8) & 0xFF,
      r: encoded & 0xFF
    };
  }

  function encodeAddress(prefix, q, r) {
    var encoded = (((q & 0xFF) << 8) | (r & 0xFF)).toString(16).toUpperCase();
    return prefix + "Salle-0x" + ("0000" + encoded).slice(-4);
  }

  function pickUnique(pool, count, random) {
    var remaining = pool.slice();
    var selected = [];
    while (selected.length < count && remaining.length > 0) {
      var index = Math.floor(random() * remaining.length);
      selected.push(remaining.splice(index, 1)[0]);
    }
    return selected;
  }

  function generateRoom(address) {
    if (typeof address !== "string" || address.length === 0) {
      throw new TypeError("Une adresse de salle non vide est requise.");
    }
    if (!root.MUSEE_DATA || !Array.isArray(root.MUSEE_DATA)) {
      throw new Error("Chargez data.js avant babelEngine.js.");
    }

    var coords = parseAddress(address);
    var isZero = /^Aile-0\/Salle-0{4}$/i.test(address);
    var seed = hashString(address);
    var random = mulberry32(seed);
    var pool = isZero
      ? root.MUSEE_DATA.filter(function (item) {
          return item.estReelle && item.estMajeure;
        })
      : root.MUSEE_DATA;

    var room = {
      adresse: address,
      theme: isZero ? "La Salle Zéro — les grandes réussites de l'humanité" : THEMES[Math.floor(random() * THEMES.length)],
      portes: DIRECTIONS.map(function (direction) {
        return {
          direction: direction.nom,
          adresse: encodeAddress(
            coords.prefix,
            coords.q + direction.dq,
            coords.r + direction.dr
          )
        };
      }),
      expositions: pickUnique(pool, 3, random),
      salleZero: isZero
    };

    if (isZero) {
      room.messageVictoire = "Vous avez retrouvé les réussites qui ont changé l'humanité. La mémoire du futur est sauvée !";
    }

    return room;
  }

  function getEphemeralExhibition(dateString) {
    if (typeof dateString !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      throw new TypeError("Date invalide. Format attendu : AAAA-MM-JJ.");
    }

    var parsedDate = new Date(dateString + "T00:00:00Z");
    if (isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dateString) {
      throw new TypeError("Date invalide. Format attendu : AAAA-MM-JJ.");
    }
    if (!root.MUSEE_DATA || !Array.isArray(root.MUSEE_DATA)) {
      throw new Error("Chargez data.js avant babelEngine.js.");
    }

    var random = mulberry32(hashString(dateString));
    var pool = root.MUSEE_DATA.filter(function (item) {
      return !(item.estReelle && item.estMajeure);
    });
    if (pool.length < 3) {
      throw new Error("Au moins trois expositions hors Salle Zéro sont requises.");
    }

    return {
      date: dateString,
      theme: THEMES[Math.floor(random() * THEMES.length)],
      expositions: pickUnique(pool, 3, random)
    };
  }

  root.BabelEngine = Object.freeze({
    generateRoom: generateRoom,
    getEphemeralExhibition: getEphemeralExhibition
  });
})(globalThis);
