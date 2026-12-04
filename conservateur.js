(function (root) {
  "use strict";

  var ZERO_ADDRESS = "Aile-0/Salle-0000";
  var DIRECTIONS = ["est", "nord-est", "nord-ouest", "ouest", "sud-ouest", "sud-est"];

  function hashString(text) {
    var hash = 2166136261;
    for (var i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function frayLevel(stability) {
    if (stability <= 20) {
      return 4;
    }
    if (stability <= 40) {
      return 3;
    }
    if (stability <= 60) {
      return 2;
    }
    if (stability <= 80) {
      return 1;
    }
    return 0;
  }

  function distortText(text, stability, seed) {
    var level = frayLevel(stability);
    if (level === 0) {
      return text;
    }

    var eraseRatio = [0, 0.05, 0.13, 0.25, 0.4][level];
    var fragments = text.split(/(\s+)/);
    var candidates = [];
    var wordsToErase = {};

    fragments.forEach(function (fragment, index) {
      var wordMatch = /^([^A-Za-zÀ-ÖØ-öø-ÿ]*)([A-Za-zÀ-ÖØ-öø-ÿ]{4,})([^A-Za-zÀ-ÖØ-öø-ÿ]*)$/.exec(fragment);
      if (wordMatch) {
        candidates.push({
          index: index,
          word: wordMatch[2],
          prefix: wordMatch[1],
          suffix: wordMatch[3],
          score: hashString(seed + "|" + index + "|" + wordMatch[2])
        });
      }
    });

    candidates.sort(function (a, b) {
      return a.score - b.score;
    });
    var count = Math.min(candidates.length, Math.max(1, Math.ceil(candidates.length * eraseRatio)));
    candidates.slice(0, count).forEach(function (candidate) {
      wordsToErase[candidate.index] = candidate.prefix + "…" + candidate.suffix;
    });

    return fragments.map(function (fragment, index) {
      return Object.prototype.hasOwnProperty.call(wordsToErase, index)
        ? wordsToErase[index]
        : fragment;
    }).join("").replace(/\s{2,}/g, " ");
  }

  function blurYear(year, stability) {
    var value = String(year);
    return stability <= 40 && /^20\d{2}$/.test(value) ? "20??" : value;
  }

  function createSession(initialAddress) {
    if (typeof initialAddress !== "string" || initialAddress.length === 0) {
      throw new TypeError("Une adresse initiale est requise pour le Conservateur.");
    }

    var currentAddress = initialAddress;
    var stability = 100;
    var transitions = 0;
    var mode = "guided";
    var finished = false;
    var won = false;
    var lost = false;

    function getState() {
      return {
        currentAddress: currentAddress,
        stability: stability,
        transitions: transitions,
        mode: mode,
        finished: finished,
        won: won,
        lost: lost
      };
    }

    function enterRoom(address) {
      if (finished) {
        return { allowed: false, changed: false, state: getState() };
      }
      if (address === currentAddress) {
        return { allowed: true, changed: false, state: getState() };
      }

      var nextStability = Math.max(0, stability - 8);
      if (nextStability <= 4 && address.toLowerCase() !== ZERO_ADDRESS.toLowerCase()) {
        stability = 0;
        finished = true;
        lost = true;
        return { allowed: false, changed: false, state: getState() };
      }

      stability = nextStability;
      transitions += 1;
      currentAddress = address;
      if (address.toLowerCase() === ZERO_ADDRESS.toLowerCase()) {
        finished = true;
        won = true;
      }
      return { allowed: true, changed: true, state: getState() };
    }

    function setMode(nextMode) {
      if (nextMode !== "guided" && nextMode !== "free") {
        throw new TypeError("Mode inconnu : choisissez guided ou free.");
      }
      mode = nextMode;
      return getState();
    }

    function reset() {
      currentAddress = initialAddress;
      stability = 100;
      transitions = 0;
      mode = "guided";
      finished = false;
      won = false;
      lost = false;
      return getState();
    }

    function comment(room) {
      var messages = [
        "Bienvenue. Je suis le Conservateur ; je veille sur les traces que le temps n'a pas encore effacées.",
        "Prenez votre temps. Une invention vraie laisse souvent une empreinte plus nette qu'un faux souvenir.",
        "J'entends cette salle murmurer : « " + room.theme + " ». Regardez bien ce qu'elle choisit de conserver."
      ];
      return messages[hashString(room.adresse) % messages.length];
    }

    function recommendation(room) {
      if (!room.portes || room.portes.length === 0) {
        return null;
      }
      var index = hashString(room.adresse + "|conservateur") % room.portes.length;
      return room.portes[index];
    }

    function clue() {
      if (stability > 80) {
        return "Le chemin le plus court ne passe peut-être pas par une porte.";
      }
      if (stability > 60) {
        return "L'aile que vous cherchez se compte à partir de zéro.";
      }
      if (stability > 40) {
        return "Le mot « Aile » précède un zéro ; la salle se trouve au point d'origine.";
      }
      if (stability > 20) {
        return "Quatre chiffres identiques désignent la salle située à l'origine.";
      }
      return "Aile-0 / Salle-0000. Entrez cette adresse avant que le dernier souvenir ne s'efface.";
    }

    return Object.freeze({
      getState: getState,
      enterRoom: enterRoom,
      setMode: setMode,
      reset: reset,
      comment: comment,
      recommendation: recommendation,
      clue: clue
    });
  }

  root.Conservateur = Object.freeze({
    createSession: createSession,
    distortText: distortText,
    blurYear: blurYear,
    frayLevel: frayLevel,
    directions: DIRECTIONS
  });
})(globalThis);
