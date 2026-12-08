// Checks for the typed-name filter (names.mjs isRude / cleanName). Run: node backend/api/test-names.mjs
import assert from "node:assert/strict";
import { isRude, cleanName, nameKey, NAME_FIRST, NAME_SECOND } from "./names.mjs";

const BAD = ["f u c k", "FuUuUck", "phuck", "fvck", "Fcuk", "shlt", "Shiiiit", "Kunt", "a s s", "Assss", "bitchh", "Biatch", "N i g g a", "bigdick",
  "tits", "t i t s", "Mr Smith", "Miss", "Teacher", "kcuf", "pussycat", "ѕhit", "Cυnt", "boobies", "kys", "sexy sam", "dumb", "Hitler", "Big Butt",
  "fukboi", "wanker", "Arse", "Poo Head", "diiiick", "bítch", "W-A-N-K", "p e n i s", "Sl ut", "Tw4t", "Nazi", "Retard", "Gay", "Kill Me",
  "Dick Head", "Bum Bum", "Fat Jack", "Ugly", "Stupid", "Shag", "Kurwa", "Fuq", "Phuk", "Fukk", "Azz", "Fart Face", "Willy", "Hoe", "Poop"];
const GOOD = ["Cassie", "Scunthorpe", "Hello", "Sam K", "Ashley", "Matilda", "Titus", "Grace", "Hannah", "Shaun", "Penelope", "Dexter", "Michelle",
  "Harry", "Sasha", "Nicola", "Fabian", "Bassam", "Assad", "Charlie", "Mohammed", "Zoe", "Lewis", "Oscar", "Leo", "Ellis", "Emily", "Jacob",
  "Olivia", "Freddie", "Isla", "Archie", "Ava", "Noah", "Amelia", "Muhammad", "Sophia", "Jack", "Mia", "Thomas", "Ruby", "Ali", "Aisha",
  "Precious", "Kacper", "Zuzanna", "Dominik", "Wiktoria", "Nikola", "Priya", "Arjun", "Fatima", "Yusuf", "Hamza", "Ibrahim", "Chloe", "Ella",
  "Lily", "Poppy", "Daisy", "Ivy", "Rosie", "Evie", "Florence", "Willow", "Luna", "Alfie", "George", "Oliver", "Theo", "Arthur", "Henry",
  "Finley", "Teddy", "Reggie", "Ronnie", "Tommy", "Bobby", "Billy", "Kai", "Toby", "Max", "Stanley", "Dylan", "Jude", "Rory", "Elijah",
  "Ezra", "Mason", "Logan", "Ethan", "Harrison", "Benjamin", "Riley", "Sienna", "Phoebe", "Harper", "Scarlett", "Erin", "Eliza", "Molly",
  "Hallie", "Esme", "Maya", "Lyla", "Penny", "Clara", "Nancy", "Martha", "Jessica", "Sofia", "Holly", "Imogen", "Lottie", "Heidi", "Bella",
  "Dominic", "Shikha", "Ashish", "Harshit", "Rohit", "Mohit", "Sumit", "Hitesh", "Sakura", "Kumar", "Zoë", "Siobhán", "Łukasz", "Oskar",
  "Jakub", "Szymon", "Filip", "Mateusz", "Andrei", "Ioana", "Mihai", "Elena", "Ahmed", "Omar", "Bilal", "Zainab", "Maryam", "Hassan", "Hussain",
  "Usman", "Abdul", "Sanjay", "Deepak", "Anjali", "Kiran", "Raj", "Ravi", "Tariq", "Nadia", "Kofi", "Ama", "Chidi", "Tunde", "Ngozi", "Amara",
  "Jayden", "Tyler", "Kyle", "Connor", "Callum", "Liam", "Sean", "Niamh", "Aoife", "Ciara", "Megan", "Bethany", "Lauren", "Courtney",
  "Jordan", "Kayden", "Brooke", "Paige", "Summer", "Jasmine", "Leah", "Hope", "Faith", "Liberty", "Harley", "Alexis", "Morgan", "Mackenzie",
  "Duncan", "Hamish", "Angus", "Craig", "Stuart", "Gareth", "Rhys", "Dafydd", "Cerys", "Bronwen", "Anne-Marie", "O'Brien", "Jo", "Ed", "Al",
  "Sam Smith", "Big Ben", "Cool Kid", "Space Cat", "Ninja Gamer", "Lucky Star", "Hassan Ali", "Mustafa", "Eshal", "Ayesha", "Arshad"];
assert.deepEqual(BAD.filter((n) => !isRude(n)), [], "should block");
assert.deepEqual(GOOD.filter((n) => isRude(n)), [], "should allow");
// Every random name the server makes passes the filter
for (const a of NAME_FIRST) for (const b of NAME_SECOND) assert.ok(!isRude(a + " " + b), "random name blocked: " + a + " " + b);

assert.deepEqual(cleanName("  sam   smith "), { name: "Sam Smith" });
assert.equal(cleanName("x").error, "name_short");
assert.equal(cleanName("Sh1t").error, "name_letters");      // no numbers
assert.equal(cleanName("$am").error, "name_letters");       // no symbols
assert.equal(cleanName("Вася").error, "name_letters");      // plain (Latin) letters only
assert.equal(cleanName("abcdefghijklmnopq").error, "name_long");
assert.equal(cleanName("f u c k").error, "name_rude");
assert.equal(nameKey("Saaam  K"), nameKey("sam-k"));
console.log("names ok");
