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
