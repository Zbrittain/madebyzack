// The game characters pupils pick from in a game lobby (like Blooket): one of each per game, so
// everyone can tell who is who. Each is a ready-made pixel character drawn by assets/avatar.js.
// Only free and bought items are used, never badge-only or teacher-only ones.
// The order matters: a character's number is stored on the player, so add new ones at the end.

const SKINS = 8, EYES = ["bright", "round", "happy", "calm"], MOUTHS = ["smile", "big", "smile", "calm", "oh"];
const TOPS = ["hoodie", "tee_coral", "jumper", "stripy", "polo", "hoodie_purple", "jacket", "tee_mustard", "rugby", "jumper_green", "shirt", "hoodie_red"];
const BOTTOMS = ["trousers", "jeans", "joggers", "shorts", "cargo", "skirt"];

// [hat or "", hair style, hair colour (0-7), gadget or "", glasses or ""]
const HEADS = [
  ["wizard_purple", "long", 5, "", ""], ["wizard_teal", "short", 0, "", "round"], ["chef", "curly", 1, "tache", ""],
  ["cowboy", "short", 3, "", ""], ["cowboy_navy", "long", 4, "scarf", ""], ["viking", "braids", 3, "", ""],
  ["propeller", "spiky", 6, "", ""], ["propeller_teal", "curly", 0, "", "square"], ["crown", "long", 4, "", ""],
  ["crown_teal", "short", 1, "bowtie", ""], ["party", "curly", 0, "", ""], ["party_sky", "short", 7, "", ""],
  ["party_green", "bun", 0, "", "round"], ["cone", "spiky", 0, "", ""], ["grad", "long", 1, "", "square"],
  ["beret", "long", 0, "", ""], ["beret_navy", "short", 4, "tache", ""], ["beret_mustard", "curly", 1, "", ""],
  ["bucket", "short", 3, "shades", ""], ["bucket_green", "long", 6, "", ""], ["beanie", "long", 4, "", ""],
  ["beanie_navy", "short", 0, "phones", ""], ["beanie_mustard", "curly", 3, "", "round"], ["beanie_purple", "short", 1, "", ""],
  ["cap", "short", 0, "", ""], ["cap_red", "pony", 4, "", ""], ["cap_green", "curly", 1, "pencil", ""],
  ["cap_mustard", "short", 3, "", "square"], ["headband", "long", 3, "", ""], ["headband_red", "curly", 0, "", ""],
  ["hijab", "short", 0, "", ""], ["hijab_rose", "short", 0, "", "round"], ["hijab_teal", "short", 0, "", ""],
  ["hijab_sand", "short", 0, "pencil", ""], ["hijab_black", "short", 0, "", "square"], ["hijab_purple", "short", 0, "scarf", ""],
  ["", "spiky", 6, "", ""], ["", "spiky", 3, "phones", ""], ["", "curly", 0, "", ""], ["", "curly", 1, "", "round"],
  ["", "long", 4, "", ""], ["", "long", 7, "", ""], ["", "pony", 1, "", ""], ["", "pony", 6, "visor", ""],
  ["", "bun", 5, "", "round"], ["", "bun", 0, "", ""], ["", "braids", 0, "", ""], ["", "braids", 3, "", "square"],
  ["", "buzz", 0, "", ""], ["", "short", 4, "shades", ""], ["", "short", 0, "tache", ""], ["", "short", 5, "monocle", ""],
  ["", "long", 0, "phones", ""], ["", "curly", 3, "visor_purple", ""], ["", "spiky", 7, "phones_navy", ""], ["", "short", 1, "", "square"],
  ["", "buzz", 5, "bowtie", ""], ["", "pony", 4, "visor", ""], ["", "long", 6, "", "round"], ["", "spiky", 1, "", ""],
];

export const CREW = HEADS.map(([hat, hair, hairC, gadget, glasses], i) => ({
  skin: (i * 3) % SKINS, eyes: EYES[i % EYES.length], mouth: MOUTHS[(i * 2) % MOUTHS.length], feat: i % 5 === 1 ? ["cheeks"] : i % 7 === 3 ? ["freckles"] : [],
  glasses: glasses || "none", hair, hairC, top: TOPS[i % TOPS.length], bottom: BOTTOMS[(i * 5) % BOTTOMS.length], shoes: "trainers",
  hat: hat || "none", gadget: gadget || "none", pet: "none",
}));

// Creature characters (added 2026-12-07, Zack asked for more, plus a pig in a suit).
// [creature, top, bottom, shoes, eyes, mouth, gadget]. Drawn by SPEC in assets/avatar.js.
const CREATURES = [
  ["pig", "blazer", "trousers", "school", "bright", "smile", "phone"],
  ["robot", "space", "joggers", "boots", "round", "calm", "none"],
  ["alien", "tee_purple", "cargo", "hightops", "bright", "big", "none"],
  ["cat", "hoodie_purple", "jeans", "trainers", "happy", "smile", "none"],
  ["dog", "football", "shorts", "trainers", "bright", "big", "none"],
  ["bear", "jumper_red", "trousers", "boots", "round", "smile", "scarf"],
  ["panda", "puffer", "joggers", "trainers", "bright", "smile", "none"],
  ["frog", "stripy", "shorts", "wellies", "bright", "smile", "none"],
  ["fox", "jacket_navy", "jeans", "trainers", "happy", "big", "none"],
  ["bunny", "polo_rose", "skirt", "trainers", "round", "oh", "none"],
  ["tiger", "rugby", "cargo", "hightops", "calm", "big", "none"],
  ["monkey", "tee_mustard", "shorts", "trainers", "bright", "big", "phones"],
  // Brain rot crew (2026-12-07): cup ballerina, wooden log with a stick, shark in trainers, croc pilot,
  // big-nosed tree, cactus elephant, banana monkey, ninja coffee cup. Our own pixel takes.
  ["cup", "tee_rose", "skirt_rose", "school_rose", "bright", "smile", "none"],
  ["log", "tee_sand", "shorts", "trainers", "round", "calm", "stick"],
  ["shark", "tee_sky", "shorts", "trainers_sky", "bright", "smile", "none"],
  ["croc", "jacket_brown", "cargo", "boots", "bright", "smile", "scarf"],
  ["tree", "jumper_green", "trousers", "boots", "round", "calm", "none"],
  ["cactus", "tee_green", "shorts", "trainers", "happy", "smile", "none"],
  ["banana", "tee_mustard", "joggers", "trainers", "bright", "big", "none"],
  ["ninjacup", "hoodie_black", "joggers_black", "school", "calm", "calm", "none"],
  // Blue goo guy holding goo (Zack, 2026-12-07)
  ["goo", "tee_navy", "joggers", "trainers_sky", "bright", "big", "goo"],
];
for (const [head, top, bottom, shoes, eyes, mouth, gadget] of CREATURES)
  CREW.push({ head, skin: 0, eyes, mouth, feat: [], glasses: "none", hair: "none", hairC: 0, top, bottom, shoes, hat: "none", gadget, pet: "none" });

// Guest robots (Zack, 2026-12-12, stage 2 of the character plan): pupils who aren't signed in pick a robot,
// signed-in pupils pick a person. Three models that differ by head shape (box Bitbot, round Roundbot,
// upside-down triangle Tribot), the same legs, in 12 site colours: 36, enough for a big class.
// Drawn by vbot() in assets/avatar.js. They come after the people, so the old numbers never move.
export const ROBOT_FIRST = CREW.length;
export const ROBOT_COLOURS = [["Purple", "#6a3fb0"], ["Teal", "#0f8a7e"], ["Blue", "#2f62a8"], ["Gold", "#f4b740"], ["Pink", "#d6456b"], ["Green", "#3c9a4e"],
  ["Orange", "#e07a3a"], ["Silver", "#b9c4d6"], ["Red", "#c8453d"], ["Sky", "#4f8fd6"], ["Mint", "#5fc8a8"], ["Lilac", "#a98be0"]];
for (const bot of ["bit", "round", "tri"]) for (const [name, c] of ROBOT_COLOURS) CREW.push({ bot, c, name });
export const isRobot = (i) => !!(CREW[i] && CREW[i].bot);
