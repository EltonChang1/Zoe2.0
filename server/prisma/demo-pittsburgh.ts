import type { ObjectType, PrismaClient } from "@prisma/client";

import { recalculateCityRankingList } from "../src/lib/city-ranking.js";

type DemoObjectSeed = {
  id: string;
  type: ObjectType;
  title: string;
  subtitle: string;
  neighborhood: string;
  tags: string[];
  shortDescriptor: string;
  heroImage: string;
  sourceUrl: string;
};

type ListTemplate = {
  key: string;
  title: string;
  category: string;
  description: string;
  officialListId: string | null;
  pool: readonly string[];
};

const PITTSBURGH_CITY_ID = "city_pittsburgh";
const CLARA_ID = "U000";
/** Synthetic Pittsburgh cohort size (UPGH0001 …). */
const DEMO_USER_COUNT = 2000;
/** Each demo user should look active without overwhelming local seed time. */
const DEMO_POSTS_PER_USER = 10;
const DEMO_ENTRIES_PER_LIST = 10;
/** Fixed width for UPGH/LPGH/PPGH user-index segments (supports up to 9999). */
const DEMO_USER_ID_PAD = 4;
/** Clara (U000) follows the first N demo users for a realistic home feed. */
const CLARA_FOLLOWS_DEMO_USERS_MAX = 150;
/** Batch Prisma writes to keep seed time reasonable. */
/** Keep interactive `$transaction` payloads within comfortable limits (users run 2 ops each). */
const SEED_TX_BATCH = 40;
const CREATE_MANY_CHUNK = 2500;
/** Cap engagement density so ~4k posts do not generate millions of rows. */
const DEMO_LIKES_PER_POST_MIN = 3;
const DEMO_LIKES_PER_POST_MAX = 8;
const DEMO_SAVES_PER_POST_MIN = 1;
const DEMO_SAVES_PER_POST_MAX = 3;

const OFFICIAL_DEMO_CITY_LISTS = [
  {
    id: "citylist_pittsburgh_best_spots",
    title: "Pittsburgh's Best Places to Go",
    slug: "best-places-to-go",
    category: "places_to_go",
  },
  {
    id: "citylist_pittsburgh_best_restaurants",
    title: "Pittsburgh's Best Restaurants",
    slug: "best-restaurants",
    category: "restaurant",
  },
  {
    id: "citylist_pittsburgh_best_cafes",
    title: "Pittsburgh's Best Cafés",
    slug: "best-cafes",
    category: "cafe",
  },
] as const;

const RESTAURANT_IMAGES = [
  unsplash("1414235077428-338989a2e8c0"),
  unsplash("1552566626-52f8b828add9"),
  unsplash("1517248135467-4c7edcad34c4"),
  unsplash("1555396273-367ea4eb4db5"),
  unsplash("1551218808-94e220e084d2"),
  unsplash("1498654896293-37aacf113fd9"),
  unsplash("1544025162-d76694265947"),
  unsplash("1559339352-11d035aa65de"),
  unsplash("1466978913421-dad2ebd01d17"),
  unsplash("1481833761820-0509d3217039"),
] as const;

const CAFE_IMAGES = [
  unsplash("1453614512568-c4024d13c249"),
  unsplash("1501339847302-ac426a4a7cbb"),
  unsplash("1442512595331-e89e73853f31"),
  unsplash("1495474472287-4d71bcdd2085"),
  unsplash("1509042239860-f550ce710b93"),
  unsplash("1511920170033-f8396924c348"),
  unsplash("1521017432531-fbd92d768814"),
  unsplash("1521302080334-4bebac2763a6"),
  unsplash("1523942839745-7848c839b661"),
  unsplash("1517701604599-bb29b565090c"),
] as const;

const SHOE_IMAGES = [
  unsplash("1542291026-7eec264c27ff", "wide"),
  unsplash("1549298916-b41d501d3772", "wide"),
  unsplash("1460353581641-37baddab0fa2", "wide"),
  unsplash("1608231387042-66d1773070a5", "wide"),
  unsplash("1595950653106-6c9ebd614d3a", "wide"),
  unsplash("1600185365483-26d7a4cc7519", "wide"),
  unsplash("1584735175315-9d5df23860e6", "wide"),
  unsplash("1491553895911-0055eca6402d", "wide"),
] as const;

const SPOT_IMAGES = [
  unsplash("1470337458703-46ad1756a187"),
  unsplash("1514933651103-005eec06c04b"),
  unsplash("1524995997946-a1c2e315a42f"),
  unsplash("1496307653780-42ee777d4833"),
  unsplash("1500530855697-b586d89ba3ee"),
  unsplash("1449824913935-59a10b8d2000"),
  unsplash("1500534314209-a25ddb2bd429"),
  unsplash("1518005020951-eccb494ad742"),
] as const;

const RESTAURANTS: readonly DemoObjectSeed[] = [
  restaurant("OPGH_R001", "Altius", "Modern American · skyline", "Mount Washington", ["skyline", "date-night", "special-occasion"], "Polished dining above Grandview with a city-view mood.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R002", "Apteka", "Vegan Eastern European", "Bloomfield", ["vegan", "eastern-european", "cool-room"], "Counter-service plates that make a weeknight feel intentional.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R003", "Pusadee's Garden", "Thai · garden patio", "Lawrenceville", ["thai", "garden", "date-night"], "A soft-lit Thai spot built for sharing and lingering.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R004", "Morcilla", "Spanish small plates", "Lawrenceville", ["spanish", "small-plates", "lively"], "A compact small-plates room with high-energy ordering.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R005", "DiAnoia's Eatery", "Italian · Strip District", "Strip District", ["italian", "pasta", "comfort"], "Pasta, pastry, and the kind of room people keep recommending.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R006", "Kaya", "Island-inspired", "Strip District", ["island", "colorful", "group"], "Bright plates and a room that works for nearly any group.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R007", "Bar Marco", "Wine bar · minimal", "Strip District", ["wine", "brunch", "date-night"], "Minimal, intimate, and easy to make feel like your idea.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R008", "Primanti Bros.", "Pittsburgh classic", "Strip District", ["classic", "sandwiches", "late-night"], "The original sandwich stop when the city has to explain itself.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R009", "Pamela's Diner", "Breakfast classic", "Strip District", ["breakfast", "cash-only", "classic"], "A breakfast counter that feels like a Pittsburgh errand done right.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R010", "DeLuca's Diner", "Breakfast · diner", "Strip District", ["breakfast", "diner", "comfort"], "Big breakfast energy in the middle of the Strip.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R011", "Kelly O's Diner", "Breakfast · lunch", "Strip District", ["breakfast", "lunch", "classic"], "A no-fuss diner pick for morning plans that become lunch.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R012", "BALVANERA", "Argentinean · steak", "Strip District", ["argentinean", "steak", "seasonal"], "Steak-night energy without making the whole evening too formal.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R013", "Novo Asian Food Hall", "Asian food hall", "Strip District", ["food-hall", "group", "casual"], "The useful answer when nobody in the group wants the same thing.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R014", "Roland's Seafood Grill", "Seafood · Strip District", "Strip District", ["seafood", "casual", "bar"], "Seafood plates in a room that still feels neighborhood-first.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R015", "Coop De Ville", "Chicken · games", "Strip District", ["fried-chicken", "games", "group"], "The group hang when dinner needs a little noise around it.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R016", "Gaucho Parrilla Argentina", "Wood-fired · downtown", "Downtown", ["wood-fired", "argentinean", "lunch"], "Smoky, direct, and built for people who order with confidence.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R017", "Casbah", "Mediterranean · Shadyside", "Shadyside", ["mediterranean", "patio", "date-night"], "A Shadyside staple for when dinner should feel composed.", "https://www.pittsburghmagazine.com/pittsburghs-11-essential-restaurants/"),
  restaurant("OPGH_R018", "Eleven", "Contemporary American", "Strip District", ["polished", "wine", "special-occasion"], "A dressed-up Strip District standby with a calm, grown-up pace.", "https://www.pittsburghmagazine.com/pittsburghs-11-essential-restaurants/"),
  restaurant("OPGH_R019", "Point Brugge Cafe", "Neighborhood bistro", "Point Breeze", ["bistro", "mussels", "neighborhood"], "A neighborhood table that makes dinner feel unforced.", "https://www.pittsburghmagazine.com/pittsburghs-11-essential-restaurants/"),
  restaurant("OPGH_R020", "Dish Osteria", "Italian · South Side", "South Side", ["italian", "intimate", "date-night"], "Small-room Italian that rewards getting a reservation together.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R021", "Soba", "Pan-Asian · Shadyside", "Shadyside", ["pan-asian", "lounge", "date-night"], "A sleek room for a dinner that wants one extra layer of polish.", "https://www.pittsburghmagazine.com/pittsburghs-11-essential-restaurants/"),
  restaurant("OPGH_R022", "Poulet Bleu", "French bistro", "Lawrenceville", ["french", "bistro", "romantic"], "Blue walls, bistro pacing, and a strong case for ordering dessert.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R023", "Tako", "Tacos · downtown", "Downtown", ["tacos", "downtown", "lively"], "A downtown dinner that can turn into a longer night quickly.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R024", "The Vandal", "Seasonal · Lawrenceville", "Lawrenceville", ["seasonal", "brunch", "minimal"], "A small seasonal room with good light and sharper details.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R025", "Fig & Ash", "Wood-fired · North Side", "North Side", ["wood-fired", "seasonal", "dinner"], "A North Side dinner pick with smoke, warmth, and a little drama.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R026", "Noodlehead", "Thai noodles", "Shadyside", ["thai", "noodles", "cheap-eats"], "Fast, spicy, and usually the correct answer on a rainy night.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R027", "Everyday Noodles", "Handmade noodles", "Squirrel Hill", ["noodles", "casual", "group"], "Open-kitchen noodle pulling that makes dinner feel animated.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R028", "Spak Brothers", "Pizza · vegan options", "Garfield", ["pizza", "cheap-eats", "casual"], "A casual pizza stop that still has personality in the order.", "https://www.pittsburghmagazine.com/the-25-best-restaurants-in-pittsburgh/"),
  restaurant("OPGH_R029", "Salem's Market & Grill", "Market · grill", "Strip District", ["grill", "market", "cheap-eats"], "The satisfying lunch pick when value and flavor both matter.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  restaurant("OPGH_R030", "Enrico Biscotti Cafe", "Bakery · cafe", "Strip District", ["bakery", "italian", "hidden-gem"], "A bakery-cafe stop that makes a simple morning feel collected.", "https://www.visitpittsburgh.com/blog/the-strip-district-a-local-pittsburgh-favorite/"),
];

const CAFES: readonly DemoObjectSeed[] = [
  cafe("OPGH_C001", "La Prima Espresso", "Italian espresso", "Strip District", ["espresso", "classic", "busy"], "A classic Strip District espresso stop with morning momentum.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C002", "De Fer Coffee & Tea", "Coffee · cocktails", "Strip District", ["coffee", "cocktails", "work"], "A flexible coffee room that can become an evening plan.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C003", "Commonplace Coffee", "Roaster · cafe", "Squirrel Hill", ["roaster", "study", "neighborhood"], "The kind of steady cafe that makes a laptop session behave.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C004", "Espresso a Mano", "Espresso bar", "Lawrenceville", ["espresso", "lawrenceville", "study"], "A Lawrenceville coffee stop with just enough buzz.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C005", "Tazza D'Oro", "Single-origin coffee", "Highland Park", ["single-origin", "quiet", "study"], "A careful cup for mornings when you want to reset the day.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C006", "Adda Coffee & Tea House", "Coffee · tea", "Shadyside", ["tea", "coffee", "study"], "A tea-and-coffee pick that works when the plan is half social.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C007", "Constellation Coffee", "Neighborhood cafe", "Lawrenceville", ["quiet", "neighborhood", "coffee"], "Small, warm, and good for a pause between errands.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C008", "Ineffable Ca Phe", "Vietnamese cafe", "Lawrenceville", ["vietnamese", "banh-mi", "coffee"], "Vietnamese coffee energy with lunch plans built in.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C009", "Black Forge Coffee House", "Coffee · music", "Allentown", ["music", "coffee", "dark-room"], "A coffee room with a louder personality than your calendar.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C010", "Yinz Coffee", "Pittsburgh-themed cafe", "Bloomfield", ["local", "casual", "coffee"], "The neighborhood cup when you want the city to show up in the details.", "https://www.discovertheburgh.com/pittsburgh-coffee-shops/"),
  cafe("OPGH_C011", "Caffe D'Amore", "Neighborhood coffee", "Lawrenceville", ["cozy", "neighborhood", "study"], "A soft neighborhood cafe for a slower first hour.", "https://www.discovertheburgh.com/pittsburgh-coffee-shops/"),
  cafe("OPGH_C012", "Geppetto Cafe", "Brunch · Turkish coffee", "Bloomfield", ["brunch", "turkish-coffee", "lively"], "A brunch cafe where the coffee order has its own opinion.", "https://www.axios.com/local/pittsburgh/2025/02/24/best-turkish-coffee-pittsburgh"),
  cafe("OPGH_C013", "Mediterra Cafe", "Bakery · cafe", "Lawrenceville", ["bakery", "coffee", "lunch"], "A bakery-cafe pick for people who always notice the bread.", "https://www.discovertheburgh.com/pittsburgh-coffee-shops/"),
  cafe("OPGH_C014", "The James Cafe", "Coffee · Strip District", "Strip District", ["cozy", "strip-district", "study"], "A calmer Strip District coffee stop just off the main pull.", "https://www.discovertheburgh.com/pittsburgh-coffee-shops/"),
  cafe("OPGH_C015", "Redhawk Coffee", "Coffee roaster", "Oakland", ["roaster", "oakland", "espresso"], "A campus-adjacent cup that still feels intentional.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C016", "Arriviste Coffee Bar", "Coffee bar", "Shadyside", ["coffee-bar", "bright", "study"], "Clean, bright, and useful when you need the day to sharpen.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C017", "Kaibur Coffee", "Coffee · vegan bites", "Polish Hill", ["vegan", "coffee", "neighborhood"], "A tucked-away coffee stop with enough character to remember.", "https://www.visitpittsburgh.com/blog/cozy-coffee-shops-in-pittsburgh/"),
  cafe("OPGH_C018", "Pre Amp Coffee Studio", "Coffee studio", "Squirrel Hill", ["new", "coffee", "squirrel-hill"], "A newer coffee room with Saturday energy and polished drinks.", "https://www.axios.com/local/pittsburgh/2025/12/03/pre-amp-coffee-studio-squirrel-hill-pittsburgh"),
  cafe("OPGH_C019", "Afters Cafe", "Dessert · coffee", "Squirrel Hill", ["dessert", "coffee", "late"], "Dessert-first coffee plans for when dinner needs an epilogue.", "https://mycoffeeexplorer.com/guides/pittsburgh"),
  cafe("OPGH_C020", "Shibam Coffee Co.", "Yemeni coffee", "North Oakland", ["yemeni", "cardamom", "dessert"], "Cardamom-heavy coffee and sweets that make the order feel specific.", "https://mycoffeeexplorer.com/guides/pittsburgh"),
];

const SHOES: readonly DemoObjectSeed[] = [
  shoe("OPGH_S001", "Nike Air Max 95", "Retro runner", "Pittsburgh", ["sneaker", "retro", "street"], "A layered runner that looks right against concrete and denim."),
  shoe("OPGH_S002", "Adidas Samba OG", "Low-profile classic", "Pittsburgh", ["sneaker", "classic", "daily"], "The easy low-profile pair that makes half the closet work."),
  shoe("OPGH_S003", "New Balance 990v6", "Made in USA runner", "Pittsburgh", ["runner", "comfort", "grey"], "The comfort pair that still reads considered from far away."),
  shoe("OPGH_S004", "Jordan 4 Retro", "Basketball classic", "Pittsburgh", ["jordan", "retro", "statement"], "A chunkier statement shoe for days that need shape."),
  shoe("OPGH_S005", "Nike Cortez", "Vintage low-top", "Pittsburgh", ["vintage", "low-top", "minimal"], "Clean, narrow, and good with anything cropped."),
  shoe("OPGH_S006", "Adidas Gazelle Indoor", "Suede terrace shoe", "Pittsburgh", ["suede", "terrace", "color"], "The suede pair that makes a simple outfit look more intentional."),
  shoe("OPGH_S007", "Salomon XT-6", "Trail sneaker", "Pittsburgh", ["trail", "technical", "rain"], "Technical enough for weather, styled enough for the Strip."),
  shoe("OPGH_S008", "On Cloudmonster", "Max-cushion runner", "Pittsburgh", ["runner", "comfort", "walking"], "A long-walk pair for bridges, hills, and overplanned Saturdays."),
  shoe("OPGH_S009", "Converse Chuck 70", "Canvas high-top", "Pittsburgh", ["canvas", "classic", "daily"], "Still the best answer when the outfit needs less thinking."),
  shoe("OPGH_S010", "Vans Old Skool", "Skate classic", "Pittsburgh", ["skate", "casual", "daily"], "A reliable low-stress shoe with just enough graphic line."),
  shoe("OPGH_S011", "Birkenstock Boston", "Suede clog", "Pittsburgh", ["clog", "comfort", "casual"], "The errand shoe that somehow became a full outfit decision."),
  shoe("OPGH_S012", "Dr. Martens 1460", "Leather boot", "Pittsburgh", ["boot", "leather", "rain"], "A city boot that can handle wet sidewalks and late plans."),
  shoe("OPGH_S013", "ASICS GEL-Kayano 14", "Mesh runner", "Pittsburgh", ["mesh", "runner", "silver"], "A silver runner for people who like their comfort visible."),
  shoe("OPGH_S014", "Reebok Club C 85", "Tennis classic", "Pittsburgh", ["white-sneaker", "classic", "daily"], "Soft white leather without the preciousness."),
  shoe("OPGH_S015", "Puma Palermo", "Terrace sneaker", "Pittsburgh", ["terrace", "suede", "color"], "A color-first sneaker that keeps jeans from going flat."),
];

const SPOTS: readonly DemoObjectSeed[] = [
  spot("OPGH_X001", "The Abbey on Butler Street", "Cafe · bar", "Lawrenceville", ["bar", "cafe", "date-night"], "A big Lawrenceville room that can be coffee, dinner, or a nightcap."),
  spot("OPGH_X002", "Wigle Whiskey Distillery", "Distillery", "Strip District", ["whiskey", "bar", "tour"], "A Strip District stop for when the plan needs a local pour.", "https://www.visitpittsburgh.com/neighborhoods/strip-district/strip-district-local-flavors/"),
  spot("OPGH_X003", "City of Asylum Bookstore", "Bookstore cafe", "North Side", ["books", "quiet", "study"], "A literary North Side stop for slow browsing and softer plans."),
  spot("OPGH_X004", "Carnegie Library of Pittsburgh", "Library", "Oakland", ["library", "study", "quiet"], "The serious study answer when coffee shops are doing too much."),
  spot("OPGH_X005", "Schenley Plaza", "Outdoor hang", "Oakland", ["outdoor", "study", "casual"], "An easy outdoor reset between Oakland errands."),
  spot("OPGH_X006", "Mellon Park", "Park", "Shadyside", ["outdoor", "date-night", "quiet"], "A soft walk option when dinner needs a quiet beginning."),
  spot("OPGH_X007", "Point State Park", "Park", "Downtown", ["outdoor", "views", "walk"], "The obvious view that still works when the weather behaves."),
  spot("OPGH_X008", "Clemente Bridge", "Walk", "North Shore", ["views", "walk", "classic"], "The short city walk that makes Pittsburgh feel cinematic."),
  spot("OPGH_X009", "The Government Center", "Records · bar", "North Side", ["records", "bar", "hidden-gem"], "Records, drinks, and the right amount of North Side texture."),
  spot("OPGH_X010", "Allegheny Wine Mixer", "Wine bar", "Lawrenceville", ["wine", "date-night", "low-light"], "Low-lit Lawrenceville wine energy without overcommitting the night."),
];

const OBJECTS = [...RESTAURANTS, ...CAFES, ...SHOES, ...SPOTS] as const;

const RESTAURANT_IDS = RESTAURANTS.map((object) => object.id);
const CAFE_IDS = CAFES.map((object) => object.id);
const SPOT_IDS = SPOTS.map((object) => object.id);
const PLACES_TO_GO_IDS = [
  ...RESTAURANT_IDS.slice(0, 12),
  ...CAFE_IDS.slice(0, 8),
  ...SPOT_IDS.slice(0, 6),
] as const;

const LIST_TEMPLATES: readonly ListTemplate[] = [
  {
    key: "restaurants",
    title: "My Best Pittsburgh Restaurants",
    category: "restaurant",
    description: "Rooms and meals I would send someone to first.",
    officialListId: "citylist_pittsburgh_best_restaurants",
    pool: RESTAURANT_IDS,
  },
  {
    key: "cafes",
    title: "My Best Pittsburgh Cafes",
    category: "cafe",
    description: "Coffee rooms that change the pace of the day.",
    officialListId: "citylist_pittsburgh_best_cafes",
    pool: CAFE_IDS,
  },
  {
    key: "places_to_go",
    title: "My Best Pittsburgh Places to Go",
    category: "places_to_go",
    description: "The all-purpose places that make Pittsburgh feel useful.",
    officialListId: "citylist_pittsburgh_best_spots",
    pool: PLACES_TO_GO_IDS,
  },
] as const;

const FIRST_NAMES = [
  "Ari",
  "Brielle",
  "Cam",
  "Demi",
  "Eli",
  "Fiona",
  "Gabe",
  "Hana",
  "Iris",
  "Jules",
  "Kai",
  "Leah",
  "Milo",
  "Nora",
  "Owen",
  "Pia",
  "Quinn",
  "Rae",
  "Sam",
  "Tessa",
  "Uma",
  "Vera",
  "Wes",
  "Xander",
  "Yara",
  "Zane",
] as const;

const LAST_NAMES = [
  "Ames",
  "Baker",
  "Chen",
  "Diaz",
  "Ellis",
  "Ford",
  "Gray",
  "Hayes",
  "Ito",
  "Jain",
  "King",
  "Lopez",
  "Moore",
  "Nash",
  "Ortiz",
  "Park",
  "Reed",
  "Shah",
  "Tran",
  "Vale",
  "Wong",
  "Yu",
  "Zhao",
] as const;

const BIO_FRAGMENTS = [
  "Ranks coffee by light, food by second bite.",
  "Lawrenceville walks, Strip District errands, always hungry.",
  "Saves the good booths and the better sidewalks.",
  "Sneakers, noodles, small tables, strong opinions.",
  "Pittsburgh lists for friends who text 'where should we go?'",
  "Quiet cafes, loud shoes, useful rankings.",
  "Date-night scout with a weakness for good bread.",
  "Builds weekend plans out of coffee and one great meal.",
  "Knows which spots are worth crossing a bridge for.",
  "Keeps a running list for every mood.",
] as const;

const HEADLINE_STARTERS = [
  "I would send a friend here when",
  "This is my Pittsburgh answer for",
  "Kept thinking about this after",
  "The ranking moved because",
  "This belongs higher on my list for",
  "A small thing I loved:",
  "Worth saving for",
  "This one has become my default for",
  "The reason I keep ranking this is",
  "I changed my mind after",
  "This works better than expected for",
  "The detail that made it stick:",
  "Keeping this high because",
  "My honest read after another visit:",
  "This is the move for",
  "A spot I trust most when",
] as const;

const CAPTION_ENDINGS = [
  "Nothing copied from a review, just the way it sits in my own map of the city.",
  "It feels useful without trying too hard, which is usually what keeps something ranked.",
  "I would not call it perfect, but I would absolutely repeat it.",
  "The room, timing, and order all matter here; that is why it keeps moving up.",
  "A good Pittsburgh pick because it works on an ordinary day, not only a planned one.",
  "I like places that make the choice feel calmer after you arrive.",
  "The kind of stop that makes the rest of the day easier to organize.",
  "It has enough personality to remember without turning the plan into a project.",
  "I keep comparing other places to this one, which usually says enough.",
  "The best part is that it feels repeatable, not just photogenic once.",
  "It is not trying to solve every mood, but it nails the one it owns.",
  "I would bring someone here before overexplaining why I like it.",
  "The ranking is partly about taste, partly about how easy it is to trust.",
  "It feels like the kind of pick a local would quietly keep in rotation.",
  "There is a specific rhythm to it that makes the whole plan feel less random.",
  "I left with a clear answer for when I would come back, and that matters.",
] as const;

const POST_CONTEXTS = [
  "a low-pressure first meet",
  "a solo reset",
  "a friend visiting for one day",
  "a weeknight plan",
  "a slow Sunday",
  "a post-work detour",
  "a rainy afternoon",
  "a no-drama group decision",
  "a small celebration",
  "a quick neighborhood errand",
  "a date that should feel easy",
  "a Saturday that needs one anchor",
] as const;

const POST_OBSERVATIONS = [
  "the pacing never feels rushed",
  "the room has a clear point of view",
  "the order feels obvious once you are there",
  "the neighborhood does half the work",
  "the details hold up after the first impression",
  "the whole thing feels useful, not precious",
  "it gives the plan just enough shape",
  "the atmosphere feels better in person than in a list",
  "it has the kind of consistency rankings are supposed to reward",
  "the best version of it is simple and repeatable",
  "the mood changes a little depending on when you go",
  "it makes a normal day feel more considered",
] as const;

const COMMENT_BODIES = [
  "This is the kind of ranking note I actually use.",
  "I had this lower, but you might be right.",
  "Saving this for the next weekend plan.",
  "The neighborhood context matters so much here.",
  "This moved up for me too after a second visit.",
  "Strong list energy. I would swap the order slightly.",
  "That caption is exactly the distinction.",
  "Adding this to my Pittsburgh map.",
  "I trust this more than a generic top ten list.",
  "The vibe read is accurate.",
] as const;

export async function seedPittsburghDemo(
  prisma: PrismaClient,
  passwordHash: string,
) {
  await seedOfficialLists(prisma);
  const users = buildDemoUsers();
  const demoUserIds = new Set(users.map((user) => user.id));

  await prisma.user.deleteMany({
    where: {
      AND: [
        { id: { startsWith: "UPGH" } },
        { id: { notIn: [...demoUserIds] } },
      ],
    },
  });

  for (let offset = 0; offset < users.length; offset += SEED_TX_BATCH) {
    const slice = users.slice(offset, offset + SEED_TX_BATCH);
    await prisma.$transaction(
      slice.flatMap((user) => [
        prisma.user.upsert({
          where: { id: user.id },
          update: {
            email: user.email,
            handle: user.handle,
            displayName: user.displayName,
            bio: user.bio,
            avatarUrl: user.avatarUrl,
            emailVerifiedAt: new Date(),
            emailVerificationTokenHash: null,
            emailVerificationExpiresAt: null,
            passwordHash,
          },
          create: {
            id: user.id,
            email: user.email,
            handle: user.handle,
            displayName: user.displayName,
            bio: user.bio,
            avatarUrl: user.avatarUrl,
            passwordHash,
            emailVerifiedAt: new Date(),
          },
        }),
        prisma.userCityMembership.upsert({
          where: {
            userId_cityId: { userId: user.id, cityId: PITTSBURGH_CITY_ID },
          },
          update: {
            role: user.index % 12 === 0 ? "verified_local" : "qualified_local",
            isHomeCity: true,
            trustWeight: user.index % 12 === 0 ? 1.15 : 1,
          },
          create: {
            userId: user.id,
            cityId: PITTSBURGH_CITY_ID,
            role: user.index % 12 === 0 ? "verified_local" : "qualified_local",
            isHomeCity: true,
            trustWeight: user.index % 12 === 0 ? 1.15 : 1,
          },
        }),
      ]),
    );
  }

  for (const object of OBJECTS) {
    await prisma.object.upsert({
      where: { id: object.id },
      update: {
        type: object.type,
        title: object.title,
        subtitle: object.subtitle,
        city: "Pittsburgh",
        cityId: PITTSBURGH_CITY_ID,
        neighborhood: object.neighborhood,
        tags: [...object.tags],
        shortDescriptor: object.shortDescriptor,
        heroImage: object.heroImage,
        metadata: metadataFor(object),
      },
      create: {
        id: object.id,
        type: object.type,
        title: object.title,
        subtitle: object.subtitle,
        city: "Pittsburgh",
        cityId: PITTSBURGH_CITY_ID,
        neighborhood: object.neighborhood,
        tags: [...object.tags],
        shortDescriptor: object.shortDescriptor,
        heroImage: object.heroImage,
        metadata: metadataFor(object),
      },
    });
  }

  const generatedLists = buildRankingLists(users);
  for (const list of generatedLists) {
    await prisma.rankingList.upsert({
      where: { id: list.id },
      update: {
        ownerId: list.ownerId,
        title: list.title,
        category: list.category,
        description: list.description,
        coverImage: list.coverImage,
        visibility: "public",
        cityId: PITTSBURGH_CITY_ID,
        listType: list.officialListId
          ? "official_city_connected"
          : "custom_personal",
        countsTowardCityRanking: Boolean(list.officialListId),
        linkedCityRankingListId: list.officialListId,
      },
      create: {
        id: list.id,
        ownerId: list.ownerId,
        title: list.title,
        category: list.category,
        description: list.description,
        coverImage: list.coverImage,
        visibility: "public",
        cityId: PITTSBURGH_CITY_ID,
        listType: list.officialListId
          ? "official_city_connected"
          : "custom_personal",
        countsTowardCityRanking: Boolean(list.officialListId),
        linkedCityRankingListId: list.officialListId,
      },
    });
    await prisma.rankingEntry.deleteMany({ where: { listId: list.id } });
    await prisma.rankingEntry.createMany({
      data: list.entries.map((entry) => ({
        listId: list.id,
        objectId: entry.objectId,
        rank: entry.rank,
        movement: entry.movement,
        delta: entry.delta,
        note: entry.note,
      })),
    });
  }

  const posts = buildPosts(generatedLists);
  const generatedPostIds = new Set(posts.map((post) => post.id));
  await prisma.post.deleteMany({
    where: {
      AND: [
        { id: { startsWith: "PPGH" } },
        { id: { notIn: [...generatedPostIds] } },
      ],
    },
  });

  for (let offset = 0; offset < posts.length; offset += SEED_TX_BATCH) {
    const slice = posts.slice(offset, offset + SEED_TX_BATCH);
    await prisma.$transaction(
      slice.map((post) =>
        prisma.post.upsert({
          where: { id: post.id },
          update: {
            authorId: post.authorId,
            objectId: post.objectId,
            postType: "photo",
            detailLayout: post.detailLayout,
            headline: post.headline,
            caption: post.caption,
            tags: post.tags,
            rankingListId: post.rankingListId,
            rankingRank: post.rankingRank,
            rankingMovement: post.rankingMovement,
            rankingDelta: post.rankingDelta,
            locationLabel: post.locationLabel,
            aspect: post.aspect,
            featured: post.featured,
            publishedAt: post.publishedAt,
          },
          create: {
            id: post.id,
            authorId: post.authorId,
            objectId: post.objectId,
            postType: "photo",
            detailLayout: post.detailLayout,
            headline: post.headline,
            caption: post.caption,
            tags: post.tags,
            rankingListId: post.rankingListId,
            rankingRank: post.rankingRank,
            rankingMovement: post.rankingMovement,
            rankingDelta: post.rankingDelta,
            locationLabel: post.locationLabel,
            aspect: post.aspect,
            featured: post.featured,
            publishedAt: post.publishedAt,
          },
        }),
      ),
    );
  }

  const generatedListIds = new Set(generatedLists.map((list) => list.id));
  await prisma.rankingList.deleteMany({
    where: {
      AND: [
        { id: { startsWith: "LPGH" } },
        { id: { notIn: [...generatedListIds] } },
      ],
    },
  });

  await seedSocialGraph(prisma, users);
  await seedPostEngagement(prisma, users, posts);

  for (const listId of [
    ...OFFICIAL_DEMO_CITY_LISTS.map((list) => list.id),
  ]) {
    await recalculateCityRankingList(listId, prisma);
  }

  return {
    users: users.length,
    objects: OBJECTS.length,
    rankingLists: generatedLists.length,
    posts: posts.length,
  };
}

async function seedOfficialLists(prisma: PrismaClient) {
  for (const list of OFFICIAL_DEMO_CITY_LISTS) {
    await prisma.officialCityRankingList.upsert({
      where: {
        cityId_slug: {
          cityId: PITTSBURGH_CITY_ID,
          slug: list.slug,
        },
      },
      update: {
        title: list.title,
        category: list.category,
        activeRankersCount: 0,
        contributionSource: "hybrid",
        acceptsUserContribution: true,
        isOfficial: true,
      },
      create: {
        id: list.id,
        cityId: PITTSBURGH_CITY_ID,
        title: list.title,
        slug: list.slug,
        category: list.category,
        activeRankersCount: 0,
        contributionSource: "hybrid",
        acceptsUserContribution: true,
        isOfficial: true,
      },
    });
  }
}

function buildDemoUsers() {
  return Array.from({ length: DEMO_USER_COUNT }, (_, i) => {
    const index = i + 1;
    const padded = padUser(index);
    const firstName = pick(FIRST_NAMES, i);
    const lastName = pick(LAST_NAMES, i * 7);
    const handle = `pgh.${slug(firstName)}.${slug(lastName)}${padded}`;
    return {
      id: `UPGH${padded}`,
      index,
      email: `pgh.demo${padded}@zoe.app`,
      handle,
      displayName: `${firstName} ${lastName}`,
      bio: pick(BIO_FRAGMENTS, i * 3),
      avatarUrl: `https://api.dicebear.com/9.x/personas/png?seed=zoe-pgh-${padded}&backgroundColor=f2e8dc,e7d7c9,d1d5db,c7d2fe`,
    };
  });
}

function buildRankingLists(users: ReturnType<typeof buildDemoUsers>) {
  return users.flatMap((user) =>
    LIST_TEMPLATES.map((template, listIndex) => {
      const entries = rankedEntriesFor(template, user.index, listIndex);
      const coverObject = objectById(pick(entries, 0).objectId);
      return {
        id: `LPGH${padUser(user.index)}_${template.key}`,
        ownerId: user.id,
        title: template.title,
        category: template.category,
        description: template.description,
        coverImage: coverObject.heroImage,
        officialListId: template.officialListId,
        entries,
      };
    }),
  );
}

function rankedEntriesFor(template: ListTemplate, userIndex: number, listIndex: number) {
  const entryCount = Math.min(DEMO_ENTRIES_PER_LIST, template.pool.length);
  const offset = userIndex * 3 + listIndex * 5;
  return Array.from({ length: entryCount }, (_, index) => {
    const objectId = pick(template.pool, offset + index * 2);
    return {
      objectId,
      rank: index + 1,
      movement: movementFor(userIndex + index + listIndex),
      delta: index === 0 ? null : ((userIndex + index) % 2) + 1,
      note: noteFor(template.category, objectId, userIndex + index),
    };
  });
}

function buildPosts(
  lists: ReturnType<typeof buildRankingLists>,
) {
  const listsByUser = new Map<string, typeof lists>();
  for (const list of lists) {
    const existing = listsByUser.get(list.ownerId) ?? [];
    existing.push(list);
    listsByUser.set(list.ownerId, existing);
  }

  const posts: Array<{
    id: string;
    authorId: string;
    objectId: string;
    detailLayout: "discovery_photo" | "product_hero";
    headline: string;
    caption: string;
    tags: string[];
    rankingListId: string;
    rankingRank: number;
    rankingMovement: "up" | "down" | "new" | "stable";
    rankingDelta: number | null;
    locationLabel: string;
    aspect: "tall" | "square" | "wide";
    featured: boolean;
    publishedAt: Date;
  }> = [];

  for (let i = 1; i <= DEMO_USER_COUNT; i += 1) {
    const userId = `UPGH${padUser(i)}`;
    const userLists = listsByUser.get(userId) ?? [];
    for (let postIndex = 0; postIndex < DEMO_POSTS_PER_USER; postIndex += 1) {
      const list = pick(userLists, postIndex);
      const entry = pick(list.entries, postIndex * 2 + i);
      const object = objectById(entry.objectId);
      const rank = entry.rank;
      const isShoe = object.type === "sneaker" || object.type === "fashion" || object.type === "product";
      const globalIndex = posts.length + 1;
      posts.push({
        id: `PPGH${padUser(i)}_${padSeq(postIndex + 1)}`,
        authorId: userId,
        objectId: object.id,
        detailLayout: isShoe ? "product_hero" : "discovery_photo",
        headline: headlineFor(object, rank, i + postIndex),
        caption: captionFor(object, list.title, rank, i + postIndex),
        tags: object.tags.slice(0, 5),
        rankingListId: list.id,
        rankingRank: rank,
        rankingMovement: entry.movement,
        rankingDelta: entry.delta,
        locationLabel: object.neighborhood === "Pittsburgh" ? "Pittsburgh" : object.neighborhood,
        aspect: isShoe ? "wide" : pick(["tall", "square"], i + postIndex),
        featured: globalIndex % 37 === 0,
        publishedAt: daysAgo((globalIndex % 28) + 1, globalIndex % 18),
      });
    }
  }

  return posts;
}

async function seedSocialGraph(
  prisma: PrismaClient,
  users: ReturnType<typeof buildDemoUsers>,
) {
  const rows: { followerId: string; followeeId: string }[] = [];
  const seen = new Set<string>();
  const pushFollow = (followerId: string, followeeId: string) => {
    const key = `${followerId}:${followeeId}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ followerId, followeeId });
  };
  for (const user of users) {
    for (let step = 1; step <= 12; step += 1) {
      const followee = pick(users, user.index + step * 7);
      if (followee.id === user.id) continue;
      pushFollow(user.id, followee.id);
    }
  }
  for (const user of users) {
    if (user.index > CLARA_FOLLOWS_DEMO_USERS_MAX) continue;
    pushFollow(CLARA_ID, user.id);
  }
  for (let i = 0; i < rows.length; i += CREATE_MANY_CHUNK) {
    await prisma.follow.createMany({
      data: rows.slice(i, i + CREATE_MANY_CHUNK),
      skipDuplicates: true,
    });
  }
}

async function seedPostEngagement(
  prisma: PrismaClient,
  users: ReturnType<typeof buildDemoUsers>,
  posts: ReturnType<typeof buildPosts>,
) {
  const likesRows: { userId: string; postId: string }[] = [];
  const savesRows: { userId: string; postId: string }[] = [];
  const commentsRows: {
    id: string;
    postId: string;
    authorId: string;
    body: string;
  }[] = [];
  const likeKeys = new Set<string>();
  const saveKeys = new Set<string>();

  await prisma.comment.deleteMany({ where: { id: { startsWith: "CPGH" } } });
  await prisma.like.deleteMany({ where: { postId: { startsWith: "PPGH" } } });
  await prisma.save.deleteMany({ where: { postId: { startsWith: "PPGH" } } });

  for (const [postIndex, post] of posts.entries()) {
    const likeCount =
      DEMO_LIKES_PER_POST_MIN +
      (postIndex %
        (DEMO_LIKES_PER_POST_MAX - DEMO_LIKES_PER_POST_MIN + 1));
    const saveCount =
      DEMO_SAVES_PER_POST_MIN +
      (postIndex %
        (DEMO_SAVES_PER_POST_MAX - DEMO_SAVES_PER_POST_MIN + 1));
    const commentCount = postIndex % 4 === 0 ? 2 : 1;

    for (let i = 0; i < likeCount; i += 1) {
      const user = pick(users, postIndex * 5 + i * 3);
      if (user.id === post.authorId) continue;
      const key = `${user.id}:${post.id}`;
      if (likeKeys.has(key)) continue;
      likeKeys.add(key);
      likesRows.push({ userId: user.id, postId: post.id });
    }

    for (let i = 0; i < saveCount; i += 1) {
      const user = pick(users, postIndex * 7 + i * 5);
      if (user.id === post.authorId) continue;
      const key = `${user.id}:${post.id}`;
      if (saveKeys.has(key)) continue;
      saveKeys.add(key);
      savesRows.push({ userId: user.id, postId: post.id });
    }

    for (let i = 0; i < commentCount; i += 1) {
      const user = pick(users, postIndex * 11 + i * 4);
      const commentId = `CPGH${padWide(postIndex + 1, 6)}_${padWide(i + 1, 2)}`;
      commentsRows.push({
        id: commentId,
        postId: post.id,
        authorId: user.id,
        body: pick(COMMENT_BODIES, postIndex + i),
      });
    }
  }

  for (let i = 0; i < likesRows.length; i += CREATE_MANY_CHUNK) {
    await prisma.like.createMany({
      data: likesRows.slice(i, i + CREATE_MANY_CHUNK),
      skipDuplicates: true,
    });
  }
  for (let i = 0; i < savesRows.length; i += CREATE_MANY_CHUNK) {
    await prisma.save.createMany({
      data: savesRows.slice(i, i + CREATE_MANY_CHUNK),
      skipDuplicates: true,
    });
  }
  for (let i = 0; i < commentsRows.length; i += CREATE_MANY_CHUNK) {
    await prisma.comment.createMany({
      data: commentsRows.slice(i, i + CREATE_MANY_CHUNK),
      skipDuplicates: true,
    });
  }
}

function restaurant(
  id: string,
  title: string,
  subtitle: string,
  neighborhood: string,
  tags: string[],
  shortDescriptor: string,
  sourceUrl: string,
): DemoObjectSeed {
  return {
    id,
    type: "restaurant",
    title,
    subtitle,
    neighborhood,
    tags,
    shortDescriptor,
    heroImage: pick(RESTAURANT_IMAGES, idNumber(id)),
    sourceUrl,
  };
}

function cafe(
  id: string,
  title: string,
  subtitle: string,
  neighborhood: string,
  tags: string[],
  shortDescriptor: string,
  sourceUrl: string,
): DemoObjectSeed {
  return {
    id,
    type: "cafe",
    title,
    subtitle,
    neighborhood,
    tags,
    shortDescriptor,
    heroImage: pick(CAFE_IMAGES, idNumber(id)),
    sourceUrl,
  };
}

function shoe(
  id: string,
  title: string,
  subtitle: string,
  neighborhood: string,
  tags: string[],
  shortDescriptor: string,
): DemoObjectSeed {
  return {
    id,
    type: "sneaker",
    title,
    subtitle,
    neighborhood,
    tags,
    shortDescriptor,
    heroImage: pick(SHOE_IMAGES, idNumber(id)),
    sourceUrl: "https://unsplash.com/",
  };
}

function spot(
  id: string,
  title: string,
  subtitle: string,
  neighborhood: string,
  tags: string[],
  shortDescriptor: string,
  sourceUrl = "https://www.visitpittsburgh.com/",
): DemoObjectSeed {
  return {
    id,
    type: tags.includes("bar") ? "bar" : "place",
    title,
    subtitle,
    neighborhood,
    tags,
    shortDescriptor,
    heroImage: pick(SPOT_IMAGES, idNumber(id)),
    sourceUrl,
  };
}

function objectById(id: string) {
  const object = OBJECTS.find((row) => row.id === id);
  if (!object) throw new Error(`Missing demo object ${id}`);
  return object;
}

function metadataFor(object: DemoObjectSeed) {
  return {
    seedSource: "zoe_demo",
    sourceUrl: object.sourceUrl,
    mediaSource: "licensed_web_unsplash_or_generated",
    syntheticCopy: true,
    contentPolicy: "Original synthetic Zoe captions; no copied review text.",
  };
}

function noteFor(category: string, objectId: string, index: number) {
  const object = objectById(objectId);
  const mood = pick(["reliable", "specific", "easy", "worth crossing town for", "better on a second visit"], index);
  return `${object.title} stays ${mood} for ${category.replace(/_/g, " ")}.`;
}

function headlineFor(object: DemoObjectSeed, rank: number, index: number) {
  const starter = pick(HEADLINE_STARTERS, index);
  const context = pick(POST_CONTEXTS, index * 3);
  if (object.type === "sneaker") {
    return `${starter} a #${rank} city-walk shoe.`;
  }
  return `${starter} a #${rank} ${object.neighborhood} pick for ${context}.`;
}

function captionFor(
  object: DemoObjectSeed,
  listTitle: string,
  rank: number,
  index: number,
) {
  const tags = object.tags.slice(0, 2).join(" and ");
  const observation = pick(POST_OBSERVATIONS, index * 5);
  const context = pick(POST_CONTEXTS, index * 7);
  return `${object.title} is sitting at #${rank} on ${listTitle} because the ${tags} piece feels clear to me. I would use it for ${context}; ${observation}. ${pick(CAPTION_ENDINGS, index)}`;
}

function movementFor(index: number): "up" | "down" | "new" | "stable" {
  return pick(["stable", "up", "new", "stable", "down"], index);
}

function daysAgo(days: number, hour: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(18 - (hour % 12), (hour * 7) % 60, 0, 0);
  return date;
}

function pick<T>(items: readonly T[], index: number): T {
  if (items.length === 0) throw new Error("Cannot pick from an empty seed list");
  const normalized = ((index % items.length) + items.length) % items.length;
  const item = items[normalized];
  if (item === undefined) throw new Error("Seed pick failed");
  return item;
}

function padUser(n: number) {
  return String(n).padStart(DEMO_USER_ID_PAD, "0");
}

/** Distinct post ordinal within a user id. */
function padSeq(n: number) {
  return String(n).padStart(3, "0");
}

function padWide(n: number, width: number) {
  return String(n).padStart(width, "0");
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function idNumber(id: string) {
  const match = id.match(/(\d+)$/);
  return match ? Number(match[1]) : 0;
}

function unsplash(hash: string, aspect: "portrait" | "wide" = "portrait") {
  const size = aspect === "wide" ? "w=1400" : "w=1200";
  return `https://images.unsplash.com/photo-${hash}?auto=format&fit=crop&${size}&q=80`;
}
