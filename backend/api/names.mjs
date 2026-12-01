// Names pupils use in games.
//
// Normally a pupil builds a name from two lists of friendly words (like "Turbo Pixel"), so nothing is
// typed freely. A teacher can switch on typed names for a game: those are checked for rude words here,
// then wait in the lobby until the teacher OKs them (games.mjs).
export const NAME_FIRST = ["Turbo", "Pixel", "Cosmic", "Neon", "Sonic", "Laser", "Quantum", "Atomic", "Rocket", "Super",
  "Mega", "Hyper", "Ultra", "Binary", "Digital", "Cyber", "Robo", "Electric", "Golden", "Silver", "Crystal", "Shiny",
  "Speedy", "Brave", "Clever", "Happy", "Lucky", "Mighty", "Swift", "Sunny", "Jolly", "Cheery", "Calm", "Bright",
  "Fluffy", "Bouncy", "Zippy", "Snappy", "Epic", "Stellar", "Glowing", "Magic", "Secret", "Wild", "Frosty", "Fiery", "Tiny", "Giant"];
export const NAME_SECOND = ["Pixel", "Byte", "Bit", "Robot", "Rocket", "Laptop", "Mouse", "Router", "Server", "Chip",
  "Coder", "Gamer", "Wizard", "Ninja", "Pilot", "Comet", "Planet", "Star", "Meteor", "Dragon", "Tiger", "Panda", "Otter",
  "Falcon", "Penguin", "Fox", "Owl", "Koala", "Gecko", "Dolphin", "Llama", "Puffin", "Narwhal", "Hedgehog", "Badger",
  "Squirrel", "Unicorn", "Yeti", "Phoenix", "Kraken", "Cactus", "Taco", "Waffle", "Pancake", "Muffin", "Noodle", "Pickle", "Banana"];

export function builtName(v) {
  if (!Array.isArray(v)) return null;
  const a = NAME_FIRST[v[0]], b = NAME_SECOND[v[1]];
  return Number.isInteger(v[0]) && Number.isInteger(v[1]) && a && b && a !== b ? a + " " + b : null;
}

// Words that are rude wherever they appear, even inside another word
const ANYWHERE = ["fuck", "fuk", "fck", "shit", "cunt", "wank", "bitch", "nigg", "nigga", "fag", "slut", "whore", "twat", "bollock",
  "penis", "vagina", "dildo", "porn", "rape", "pussy", "bastard", "asshole", "arsehole", "retard", "spaz", "paki", "nonce",
  "hitler", "nazi", "boob", "testic", "clit", "jizz", "sperm", "orgasm", "horny", "nude", "naked", "sexy", "milf", "bellend", "minge", "shag", "tosser", "prick", "kkk", "isis"];
// Words that are only rude on their own (so "class" and "Dickens" are fine)
const WHOLE = ["ass", "arse", "cock", "dick", "tit", "tits", "piss", "crap", "sex", "poo", "poop", "bum", "willy", "nob", "knob",
  "hoe", "ho", "gay", "lesbo", "homo", "kill", "die", "dead", "suicide", "drug", "drugs", "weed", "coke", "butt", "cum", "pee", "fart", "turd", "scum", "slag", "skank"];
const LEET = { 0: "o", 1: "i", 2: "z", 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", 9: "g", "@": "a", $: "s", "!": "i", "|": "i", "+": "t" };

const plain = (t) => t.toLowerCase().replace(/[0-9@$!|+]/g, (c) => LEET[c]).replace(/(.)\1+/g, "$1");

// Tidies a typed name: letters, numbers and single spaces, 2 to 16 characters. null if it can't be used.
export function cleanTyped(t) {
  t = String(t || "").replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();
  return t.length >= 2 ? t : null;
}

export function isRude(t) {
  const raw = String(t || ""), words = plain(raw).split(/[^a-z]+/).filter(Boolean);
  const full = raw.toLowerCase().replace(/[0-9@$!|+]/g, (c) => LEET[c]).split(/[^a-z]+/).filter(Boolean);
  const squashed = words.join(""), loose = raw.toLowerCase().replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
  if (ANYWHERE.some((w) => squashed.includes(w) || loose.includes(w))) return true;
  return words.concat(full).some((w) => WHOLE.includes(w) || WHOLE.includes(w.replace(/s$/, "")));
}

// Adds " 2", " 3"... if someone in the game already has this name
export function unique(nick, taken) {
  const t = new Set(taken.map((x) => x.toLowerCase()));
  if (!t.has(nick.toLowerCase())) return nick;
  for (let i = 2; ; i++) if (!t.has((nick + " " + i).toLowerCase())) return nick + " " + i;
}
