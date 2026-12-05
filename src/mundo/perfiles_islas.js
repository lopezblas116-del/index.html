const profile = (motif, settlement = true, dock = settlement) => Object.freeze({ motif, settlement, dock });

const profiles = {
  foosha: profile("windmill"), shells: profile("naval-fort"), naranja: profile("circus"),
  syrup: profile("mansion"), baratie: profile("floating-restaurant", false, false),
  arlong: profile("fishman-tower"), logue: profile("execution-square"), germa: profile("mobile-kingdom"),
  lvneel: profile("old-forest"), downs: profile("cliffs", false, false), flence: profile("white-city"),
  basen: profile("naval-fort"), minion: profile("frozen-cove"), ohara: profile("knowledge-tree"),
  ilusia: profile("royal-city"), kano: profile("martial-pagoda"), godvalley: profile("lost-ruins", false, false),
  baseo: profile("naval-fort"), torino: profile("bird-forest"), baterilla: profile("tropical-village"),
  bases: profile("naval-fort"), quebrada: profile("cliffs", false, false), lily: profile("snake-temple"),
  impel: profile("prison"), rusukaina: profile("wild-jungle", false, false), reverse: profile("mountain-pass", false, false),
  redport: profile("red-port"), geoise: profile("holy-city"), cactus: profile("desert-outpost"),
  karakuri: profile("clockwork-factory"), whisky: profile("bounty-town"), momoiro: profile("flower-gardens"),
  boin: profile("carnivorous-garden", false, false), littlegarden: profile("prehistoric-wilds", false, false),
  drum: profile("winter-castle"), skypiea: profile("sky-ruins", false, false),
  arabasta: profile("desert-palace"), jaya: profile("wreck-port"), longring: profile("long-grassland", false, false),
  kuraigana: profile("ruined-castle", false, false), water7: profile("canal-city"), enies: profile("judicial-fort"),
  thriller: profile("ghost-ship", false, false), sabaody: profile("mangrove-archipelago"),
  marineford: profile("naval-bay"), fishman: profile("coral-city"), g5: profile("naval-fort"),
  hachinosu: profile("pirate-stronghold"), wano: profile("wano-castle"), tottoland: profile("candy-kingdom"),
  punk: profile("split-wasteland", false, false), dressrosa: profile("colosseum-city"),
  greenbit: profile("hidden-jungle", false, false), zou: profile("walking-elephant", false, false),
  egghead: profile("future-lab"), laugh: profile("final-island", false, false),
  elbaf: profile("giant-forest"), sorbet: profile("coastal-kingdom"),
  j_swallow: profile("shipwreck-coast", false, false), j_karate: profile("dojo-island"),
  j_onyigashima: profile("oni-fortress", false, false), j_paradise: profile("grand-line"),
  "j_new-world": profile("storm-sea"), j_weatheria: profile("sky-observatory", false, false),
  j_karakuri: profile("clockwork-factory"), j_namakura: profile("ruined-settlement", false, false),
  j_rusty: profile("shipwreck-coast", false, false)
};

const themeProfiles = Object.freeze({
  desierto: profile("desert-landscape"),
  nieve: profile("snow-landscape"),
  jungla: profile("jungle-landscape"),
  oscuro: profile("dark-landscape"),
  rocosa: profile("rocky-landscape"),
  fortaleza: profile("fortified-landscape"),
  prision: profile("prison-landscape"),
  mar: profile("marine-landscape"),
  nubes: profile("sky-landscape"),
  agua: profile("canal-landscape"),
  burbujas: profile("mangrove-landscape"),
  industrial: profile("industrial-landscape"),
  futurista: profile("future-landscape"),
  dulce: profile("sweet-landscape"),
  japon: profile("japanese-landscape"),
  fuegohielo: profile("split-landscape"),
  calavera: profile("ruin-landscape"),
  blanco: profile("snow-landscape")
});

export function islandVisualProfile(island) {
  return profiles[island?.id] || themeProfiles[island?.tema] || profile("temperate-landscape");
}

export function hasIslandVisualProfile(id) {
  return Object.hasOwn(profiles, id);
}
