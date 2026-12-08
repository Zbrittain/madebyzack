// Names pupils use in games: a random pair of friendly words (like "Turbo Pixel"), given by the server,
// so nothing is ever typed (Zack, 2026-12-06).
import crypto from "node:crypto";

export const NAME_FIRST = ["Turbo", "Pixel", "Cosmic", "Neon", "Sonic", "Laser", "Quantum", "Atomic", "Rocket", "Super",
  "Mega", "Hyper", "Ultra", "Binary", "Digital", "Cyber", "Robo", "Electric", "Golden", "Silver", "Crystal", "Shiny",
  "Speedy", "Brave", "Clever", "Happy", "Lucky", "Mighty", "Swift", "Sunny", "Jolly", "Cheery", "Calm", "Bright",
  "Fluffy", "Bouncy", "Zippy", "Snappy", "Epic", "Stellar", "Glowing", "Magic", "Secret", "Wild", "Frosty", "Fiery", "Tiny", "Giant"];
export const NAME_SECOND = ["Pixel", "Byte", "Bit", "Robot", "Rocket", "Laptop", "Mouse", "Router", "Server", "Chip",
  "Coder", "Gamer", "Wizard", "Ninja", "Pilot", "Comet", "Planet", "Star", "Meteor", "Dragon", "Tiger", "Panda", "Otter",
  "Falcon", "Penguin", "Fox", "Owl", "Koala", "Gecko", "Dolphin", "Llama", "Puffin", "Narwhal", "Hedgehog", "Badger",
  "Squirrel", "Unicorn", "Yeti", "Phoenix", "Kraken", "Cactus", "Taco", "Waffle", "Pancake", "Muffin", "Noodle", "Pickle", "Banana"];


// A random name nobody else in the game has. Adds " 2", " 3"... only if every pair is somehow taken.
export function randomName(taken) {
  const t = new Set(taken.map((x) => String(x).toLowerCase()));
  for (let i = 0; i < 200; i++) {
    const a = NAME_FIRST[crypto.randomInt(NAME_FIRST.length)], b = NAME_SECOND[crypto.randomInt(NAME_SECOND.length)];
    if (a !== b && !t.has((a + " " + b).toLowerCase())) return a + " " + b;
  }
  const base = NAME_FIRST[0] + " " + NAME_SECOND[0];
  for (let i = 2; ; i++) if (!t.has((base + " " + i).toLowerCase())) return base + " " + i;
}

// ---- Names pupils type themselves (teacher switch "Pupils type their own names", Zack 2026-12-08) ----
// Checked here on the server, so a changed web page can't get round it. Pupils can only use letters
// (any accents), spaces, - and ', so number and symbol spellings (sh1t, $hit, f.u.c.k) can't be typed at all.
// Then every name is turned into several plain spellings before it is checked:
//   accents and look-alike letters from other alphabets become plain letters (Cyrillic a, Greek o, ...),
//   spaces and dashes are removed (f u c k), repeated letters are squashed (fuuuuck),
//   sound-alike swaps are tried (ph = f, v = u, k = c, z = s, y = i, ck = k, l = i ...), and it is read backwards too.
// ROOTS are blocked anywhere in the name; WORDS only as a whole word (so "Cassie", "Scunthorpe" and "Hello" are fine).
const ROOTS = ["fuck", "fuk", "fuq", "fck", "fcuk", "phuck", "fvck", "shit", "shite", "cunt", "kunt", "wank", "bitch", "biatch", "beatch",
  "nigg", "nigga", "niger", "nigr", "nibba", "fagot", "faggot", "slut", "whore", "twat", "bollock", "bellend", "penis", "vagina", "vagine",
  "porn", "dildo", "pussy", "piss", "bastard", "asshole", "arsehole", "ashole", "dick", "cocksuck", "jizz", "spunk", "sexy", "secks",
  "rapist", "raping", "nazi", "hitler", "retard", "spastic", "tranny", "lesbo", "dickhead", "knobhead", "knobend", "bumhole", "bumbum",
  "boob", "titty", "titties", "nipple", "pedo", "paedo", "nonce", "incel", "wanker", "testicle", "scrotum", "clit", "orgasm", "horny",
  "milf", "shag", "bonk", "minge", "gash", "skank", "hooker", "jerkoff", "blowjob", "handjob", "cocks", "erection",
  "bhenchod", "behenchod", "benchod", "madarchod", "chutiya", "chutia", "gandu", "kurwa", "jebac", "pierdol", "putain", "merde",
  "killyourself", "killurself", "suckmy", "kissmy", "lickmy", "myballs"];
const WORDS = ["ass", "arse", "butt", "cum", "cock", "tit", "tits", "anal", "anus", "crap", "hell", "damn", "sod", "bugger", "prick", "knob",
  "nob", "bum", "sex", "rape", "fag", "hoe", "hoes", "ho", "pimp", "gay", "homo", "dyke", "paki", "chink", "gook", "kike", "wog", "coon",
  "spaz", "mong", "isis", "kkk", "kys", "wtf", "stfu", "ffs", "omfg", "fml", "bj", "gilf", "dilf", "thot", "die", "dead", "kill", "suck", "sucks",
  "idiot", "stupid", "dumb", "moron", "loser", "ugly", "fat", "fatty", "smelly", "nerd", "weirdo", "freak", "cuck", "simp", "chuj", "pula",
  "poo", "poop", "pee", "wee", "fart", "turd", "vomit", "sick", "balls", "nuts", "willy", "boner", "booty", "pants",
  // pretending to be the teacher
  "mr", "mrs", "ms", "miss", "sir", "teacher", "admin", "host", "moderator", "staff", "head", "headteacher"];
// Innocent words that contain a blocked root: taken out before the check
const SAFE = ["scunthorpe", "penistone", "shitake", "shiitake", "dickens", "dickinson", "dickson", "benedick", "cockatoo", "cockatiel",
  "peacock", "hancock", "hitchcock", "babcock", "shuttlecock", "sussex", "essex", "wessex", "middlesex", "cocker", "dickie",
  "harshit", "dikshit", "akshit", "rakshit", "kshitij", "ishita", "shital", "therapist", "grapist", "skunthorpe", "pisstachio", "pistachio", "nonceable", "scrapist"];
// Letters from other alphabets that look like plain ones
const LOOK = { "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ј": "j", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h",
  "ѕ": "s", "ԁ": "d", "ɡ": "g", "α": "a", "ο": "o", "ρ": "p", "τ": "t", "υ": "u", "ν": "v", "ι": "i", "κ": "k", "χ": "x", "β": "b", "ε": "e",
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", "$": "s", "!": "i", "|": "i", "+": "t", "€": "e", "£": "l",
  "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "đ": "d", "ł": "l", "ı": "i", "ſ": "s" };
const SWAPS = [["ph", "f"], ["ck", "k"], ["k", "c"], ["c", "k"], ["q", "k"], ["v", "u"], ["u", "v"], ["z", "s"], ["y", "i"], ["l", "i"],
  ["i", "l"], ["w", "v"], ["x", "ks"], ["ks", "x"], ["ee", "i"], ["ea", "i"], ["oo", "u"], ["er", "a"], ["a", "e"], ["e", "a"], ["i", "e"], ["o", "u"], ["u", "o"]];

const squash = (s) => s.replace(/(.)\1+/g, "$1");        // fuuuuck = fuck
const pair = (s) => s.replace(/(.)\1{2,}/g, "$1$1");     // asssss = ass
function plain(s) {
  s = String(s || "").toLowerCase().replace(/[^\s]/g, (ch) => LOOK[ch] || ch);
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
}
// Every spelling a name could be read as
function spellings(s) {
  const out = new Set([s]);
  for (const [a, b] of SWAPS) out.add(s.split(a).join(b));
  // and all the common swaps at once
  let all = s; for (const [a, b] of [["ph", "f"], ["ck", "k"], ["q", "k"], ["v", "u"], ["z", "s"], ["y", "i"], ["l", "i"]]) all = all.split(a).join(b);
  out.add(all);
  for (const x of [...out]) { out.add(squash(x)); out.add(pair(x)); }
  return [...out];
}
const SQ_WORDS = new Set(WORDS.map(squash).filter((w) => w.length >= 3));
const RAW_WORDS = new Set(WORDS);

// Is this name rude, unkind or pretending to be a teacher? true = block it.
export function isRude(name) {
  const p = plain(name);
  if (/kkk/.test(p.replace(/[^a-z]/g, ""))) return true;
  let joined = p.replace(/[^a-z]/g, "");
  const words = p.split(/[^a-z]+/).filter(Boolean);
  // Whole words, plus the whole name squashed together (catches "a s s")
  const whole = [...words, joined];
  for (let i = 0; i + 1 < words.length; i++) whole.push(words[i] + words[i + 1]);
  for (const w of whole) for (const v of spellings(w)) {
    const bare = v.length > 3 ? v.replace(/(es|s)$/, "") : v;
    for (const x of [v, bare]) if (RAW_WORDS.has(x) || RAW_WORDS.has(pair(x)) || SQ_WORDS.has(squash(x))) return true;
  }
  // Anywhere in the name, forwards and backwards
  for (const safe of SAFE) joined = joined.split(safe).join("_");
  const back = [...joined].reverse().join("");
  for (const v of [...spellings(joined), back, squash(back), pair(back)]) {
    const sq = squash(v);
    const pv = pair(v), vv = pair(v.replace(/([aeiou])\1+/g, "$1"));
    // Roots with a double letter (nigga, bollock) are matched with repeats kept, so "Shinigami" is fine
    for (const r of ROOTS) { const sr = squash(r); if (v.includes(r) || pv.includes(r) || vv.includes(r) || (sr === r && sr.length >= 3 && sq.includes(sr)) || (sr !== r && sr.length >= 5 && sq.includes(sr))) return true; }
  }
  return false;
}

// Tidy a typed name: letters (any accents), spaces, - and ' only, 2 to 16 characters, capital first letters.
// Returns {name} or {error}: "name_short", "name_letters", "name_rude".
export function cleanName(raw) {
  let s = String(raw == null ? "" : raw).normalize("NFC").replace(/\s+/g, " ").trim();
  if (s.length > 16) return { error: "name_long" };
  if (s.replace(/[^\p{L}]/gu, "").length < 2) return { error: "name_short" };
  if (!/^[\p{Script=Latin}\s'-]+$/u.test(s)) return { error: "name_letters" };
  if (isRude(s)) return { error: "name_rude" };
  s = s.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return { name: s };
}
// The same name for checking: "Sam  K" and "sam-k" and "Saaam K" are the same name
export const nameKey = (s) => squash(plain(s).replace(/[^a-z]/g, ""));
