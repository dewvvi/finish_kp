import type { MenuItem } from '../types/pos';

export function slugifyMenuId(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const INITIAL_CATEGORY_NAMES: string[] = [
  'Noodles',
  'Rice',
  'Soup',
  'Fortunate Food',
  'Coffee',
  'Soy Milk',
  'Ice Cream',
  'Drink',
  'Bread',
  'Burger',
  'Pizza',
  'New Menu',
];

export const UPLOADED_MENU_DATA: MenuItem[] = [
  // === NOODLES (9) ===
  {
    id: slugifyMenuId('Pasta Macaroni'),
    name: 'Pasta Macaroni',
    category: 'Noodles',
    price: 20000,
    image: '/assets/menu/noodles/pasta-macaroni.jpg',
    description:
      'Makaroni lembut berbalut saus gurih keemasan dengan tumisan jamur shiitake harum dan brokoli segar renyah.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Lucky Noodle'),
    name: 'Lucky Noodle',
    category: 'Noodles',
    price: 20000,
    image: '/assets/menu/noodles/lucky-noodle.jpg',
    description:
      'Mie nabati gurih dengan pangsit kukus lembut, taburan protein nabati berbumbu, pakcoy segar, wijen sangrai, dan jeruk nipis.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spaghetti Carbonara'),
    name: 'Spaghetti Carbonara',
    category: 'Noodles',
    price: 30000,
    image: '/assets/menu/noodles/spaghetti-carbonara.jpg',
    description:
      'Spaghetti al dente dalam saus carbonara nabati yang creamy dengan taburan lada hitam tumbuk dan potongan jamur gurih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Coconut Spicy Noodle'),
    name: 'Coconut Spicy Noodle',
    category: 'Noodles',
    price: 25000,
    image: '/assets/menu/noodles/coconut-spicy-noodle.jpg',
    description:
      'Mie kuah santan pedas hangat ala laksa dengan tahu puff lembut, wortel, aneka jamur, dan pakcoy segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Green Noodle'),
    name: 'Green Noodle',
    category: 'Noodles',
    price: 30000,
    image: '/assets/menu/noodles/green-noodle.jpg',
    description:
      'Mie bayam hijau organik lengkap dengan pangsit goreng renyah, jamur shiitake panggang, pakcoy, tomat, jeruk limau, dan kuah kaldu terpisah.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Miso Ramen'),
    name: 'Miso Ramen',
    category: 'Noodles',
    price: 25000,
    image: '/assets/menu/noodles/miso-ramen.jpg',
    description:
      'Ramen kuah miso autentik yang kaya rasa dengan jagung manis, tahu goreng, rumput laut wakame, tauge, jamur shiitake, dan pakcoy.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spaghetti Green Sauce'),
    name: 'Spaghetti Green Sauce',
    category: 'Noodles',
    price: 25000,
    image: '/assets/menu/noodles/spaghetti-green-sauce.jpg',
    description:
      'Spaghetti saus hijau herbal aromatik disajikan bersama jagung manis, jamur shimeji, tomat ceri, brokoli, dan selada segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Tom Mee Soa'),
    name: 'Tom Mee Soa',
    category: 'Noodles',
    price: 25000,
    image: '/assets/menu/noodles/tom-mee-soa.jpg',
    description:
      'Misoa kuah bening lembut dan hangat berpadu pakcoy, kembang kol, wortel, dan jamur kuping yang menenangkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spaghetti Tomato Sauce'),
    name: 'Spaghetti Tomato Sauce',
    category: 'Noodles',
    price: 25000,
    image: '/assets/menu/noodles/spaghetti-tomato-sauce.jpg',
    description:
      'Spaghetti saus tomat segar berempah dengan potongan paprika warna-warni, brokoli renyah, dan selada hijau.',
    isActive: true,
  },

  // === RICE (13) ===
  {
    id: slugifyMenuId('Bisteak Rice'),
    name: 'Bisteak Rice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/bisteak-rice.jpg',
    description:
      'Nasi merah sehat dengan steak nabati panggang siram saus lada hitam, kentang goreng renyah, wortel, dan brokoli kukus.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Bright Independent Rice'),
    name: 'Bright Independent Rice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/bright-independent-rice.jpg',
    description:
      'Perpaduan nasi putih dan nasi merah dengan tempe renyah, tahu goreng, sambal pedas segar, timun, dan semangkuk kuah kuning gurih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Hainan Rice'),
    name: 'Hainan Rice',
    category: 'Rice',
    price: 30000,
    image: '/assets/menu/rice/hainan-rice.jpg',
    description:
      'Nasi hainan harum jahe disajikan bersama irisan protein panggang saus spesial, buncis rebus, acar segar, dan kuah bening goji berry.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Nori Rice'),
    name: 'Nori Rice',
    category: 'Rice',
    price: 20000,
    image: '/assets/menu/rice/nori-rice.jpg',
    description:
      'Nasi merah pulen dengan taburan rumput laut nori renyah, bawang goreng harum, kerupuk, selada, timun, dan sambal pedas.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Amicable Rice'),
    name: 'Amicable Rice',
    category: 'Rice',
    price: 20000,
    image: '/assets/menu/rice/amicable-rice.jpg',
    description:
      'Nasi goreng sayuran berwarna cerah dengan jagung manis, wortel, kacang polong, serta potongan tempe bacem manis gurih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Japanese Curry Rice'),
    name: 'Japanese Curry Rice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/japanese-curry-rice.jpg',
    description:
      'Katsu nabati renyah di atas nasi hangat dengan siraman saus kari Jepang kental, kentang, wortel, brokoli, dan sambal.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Blue Sea Fried Rice'),
    name: 'Blue Sea Fried Rice',
    category: 'Rice',
    price: 20000,
    image: '/assets/menu/rice/blue-sea-fried-rice.jpg',
    description:
      'Nasi goreng bunga telang biru alami yang unik dan gurih dengan taburan protein nabati renyah, jagung, wortel, dan lalapan segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spicy Mushroom Rice'),
    name: 'Spicy Mushroom Rice',
    category: 'Rice',
    price: 20000,
    image: '/assets/menu/rice/spicy-mushroom-rice.jpg',
    description:
      'Nasi merah hangat berpadu tumisan jamur pedas berempah, kerupuk renyah, wortel, brokoli, dan irisan timun segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('FC Fried Rice'),
    name: 'FC Fried Rice',
    category: 'Rice',
    price: 20000,
    image: '/assets/menu/rice/fc-fried-rice.jpg',
    description:
      'Nasi goreng signature Fortunate Coffee berbumbu gurih dengan tauge renyah, wortel, rolade nabati panggang, dan lalapan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fresh VegetabRice'),
    name: 'Fresh VegetabRice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/fresh-vegetabrice.jpg',
    description:
      'Nasi merah kaya serat lengkap dengan tempe bacem, tahu goreng, tumis buncis, jagung muda, kembang kol, dan wortel segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spicy Herb Fried Rice'),
    name: 'Spicy Herb Fried Rice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/spicy-herb-fried-rice.jpg',
    description:
      'Nasi goreng rempah pedas aromatik dengan taburan abon nabati gurih renyah, irisan timun, dan daun selada segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Yuba Rice'),
    name: 'Yuba Rice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/yuba-rice.jpg',
    description:
      'Nasi putih hangat dengan yuba dan tempe berlapis saus wijen pedas manis, tumis buncis jamur shiitake, dan salad segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Rainbow Rice'),
    name: 'Rainbow Rice',
    category: 'Rice',
    price: 25000,
    image: '/assets/menu/rice/rainbow-rice.jpg',
    description:
      'Sajian bento nasi telang biru, tender nabati goreng renyah, tumis kembang kol wortel, salad sayur saus wijen, dan sambal.',
    isActive: true,
  },

  // === SOUP (5) ===
  {
    id: slugifyMenuId('Dumpling Soup'),
    name: 'Dumpling Soup',
    category: 'Soup',
    price: 20000,
    image: '/assets/menu/soup/dumpling-soup.jpg',
    description:
      'Sup kuah kaldu sayur bening yang ringan berisi pangsit vegetarian lembut, sayuran hijau, bawang goreng renyah, dan daun ketumbar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Chinese Herb Soup'),
    name: 'Chinese Herb Soup',
    category: 'Soup',
    price: 50000,
    image: '/assets/menu/soup/chinese-herb-soup.jpg',
    description:
      'Sup herbal tradisional dalam claypot dengan kurma merah, goji berry, tahu lembut, jamur pilihan, dan selada segar yang menyehatkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Tomyum Soup'),
    name: 'Tomyum Soup',
    category: 'Soup',
    price: 25000,
    image: '/assets/menu/soup/tomyum-soup.jpg',
    description:
      'Sup tomyum asam pedas menyegarkan kaya rempah serai dan daun jeruk, berisi jamur shimeji, tahu, jagung muda, kembang kol, dan jamur kuping.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Seaweed Soup'),
    name: 'Seaweed Soup',
    category: 'Soup',
    price: 25000,
    image: '/assets/menu/soup/seaweed-soup.jpg',
    description:
      'Sup rumput laut wakame hangat dan gurih dengan potongan tahu putih sutra, tomat merah segar, serta taburan goji berry.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Pindang Soup'),
    name: 'Pindang Soup',
    category: 'Soup',
    price: 25000,
    image: '/assets/menu/soup/pindang-soup.jpg',
    description:
      'Sup pindang kuah kuning asam segar berempah dengan potongan nanas manis, jagung muda, buncis, tomat ceri, dan daun kemangi.',
    isActive: true,
  },

  // === FORTUNATE FOOD (31) ===
  {
    id: slugifyMenuId('Blackpaper Sauce Tofu'),
    name: 'Blackpaper Sauce Tofu',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/blackpaper-sauce-tofu.jpg',
    description:
      'Tahu panggang lembut berbalut saus lada hitam pekat aromatik dengan irisan paprika merah hijau dan taburan wijen sangrai.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Bright Curry Roll'),
    name: 'Bright Curry Roll',
    category: 'Fortunate Food',
    price: 30000,
    image: '/assets/menu/fortunate-food/bright-curry-roll.jpg',
    description:
      'Enam gulungan lumpia kulit renyah keemasan berisi isian kari berbumbu gurih di atas irisan kol ungu, kol putih, dan wortel segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Brokoli Kungpao Tofu'),
    name: 'Brokoli Kungpao Tofu',
    category: 'Fortunate Food',
    price: 35000,
    image: '/assets/menu/fortunate-food/brokoli-kungpao-tofu.jpg',
    description:
      'Tahu tumis saus kungpao spesial berpadu brokoli hijau renyah, kacang mede panggang gurih, dan cabai kering aromatik.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Cauli Flower Curry'),
    name: 'Cauli Flower Curry',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/cauli-flower-curry.jpg',
    description:
      'Kembang kol renyah dalam kuah kari kuning rempah yang kental dan gurih, diperkaya irisan cabai merah dan daun kari harum.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Chinese Vegetable Capcai'),
    name: 'Chinese Vegetable Capcai',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/chinese-vegetable-capcai.jpg',
    description:
      'Tumisan capcai kuah gurih aneka sayuran segar seperti brokoli, kembang kol, jagung muda, wortel, buncis, paprika, dan jamur kuping.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Curry Potatoes'),
    name: 'Curry Potatoes',
    category: 'Fortunate Food',
    price: 30000,
    image: '/assets/menu/fortunate-food/curry-potatoes.jpg',
    description:
      'Potongan kentang empuk dan protein nabati dimasak dalam kuah kari santan kuning kaya rempah dengan daun kari harum.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Delightful Tofu'),
    name: 'Delightful Tofu',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/delightful-tofu.jpg',
    description:
      'Potongan tahu goreng renyah bertabur bumbu herbal nori gurih, disajikan bersama acar sayur segar dan saus sambal spesial.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Eggplant Chili Sauce'),
    name: 'Eggplant Chili Sauce',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/eggplant-chili-sauce.jpg',
    description:
      'Terong ungu lembut berbalut sambal balado merah pedas nikmat dengan taburan petai segar yang menggugah selera.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Enoki Mushroom Crunchy'),
    name: 'Enoki Mushroom Crunchy',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/enoki-mushroom-crunchy.jpg',
    description:
      'Jamur enoki segar berbalut tepung berbumbu gurih yang digoreng garing keemasan, renyah di setiap gigitan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Fruit Raw'),
    name: 'Fortunate Fruit Raw',
    category: 'Fortunate Food',
    price: 30000,
    image: '/assets/menu/fortunate-food/fortunate-fruit-raw.jpg',
    description:
      'Rujak buah segar pilihan berisi nanas, pepaya, melon, stroberi, jambu air, timun, dan anggur hitam dengan saus rujak wijen gurih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Raw'),
    name: 'Fortunate Raw',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/fortunate-raw.jpg',
    description:
      'Salad segar potongan tempe, nanas, timun, paprika merah, dan kacang panggang dengan taburan biji wijen hitam dan putih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Shujiao'),
    name: 'Fortunate Shujiao',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/fortunate-shujiao.jpg',
    description:
      'Delapan pangsit kukus lipat lembut khas Fortunate berisi sayuran dan jamur cincang berbumbu gurih yang nikmat disajikan hangat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Sushi Roll'),
    name: 'Fortunate Sushi Roll',
    category: 'Fortunate Food',
    price: 30000,
    image: '/assets/menu/fortunate-food/fortunate-sushi-roll.jpg',
    description:
      'Sushi gulung nasi bunga telang biru berlapis nori dengan isian sayuran segar, siraman saus mayo nabati, dan taburan lada hitam.',
    isActive: true,
  },
  {
    id: slugifyMenuId('French Fries'),
    name: 'French Fries',
    category: 'Fortunate Food',
    price: 20000,
    image: '/assets/menu/fortunate-food/french-fries.jpg',
    description:
      'Kentang goreng potong tebal yang renyah di luar dan lembut di dalam, disajikan bersama saus cocolan creamy spesial.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fried Dumpling'),
    name: 'Fried Dumpling',
    category: 'Fortunate Food',
    price: 20000,
    image: '/assets/menu/fortunate-food/fried-dumpling.jpg',
    description:
      'Pangsit goreng renyah keemasan berisi olahan nabati dan sayuran gurih, lengkap dengan saus sambal bawang wijen.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fruit Pie'),
    name: 'Fruit Pie',
    category: 'Fortunate Food',
    price: 20000,
    image: '/assets/menu/fortunate-food/fruit-pie.jpg',
    description:
      'Tart pie kulit renyah berisi krim lembut dan topping potongan buah naga, kiwi, stroberi, serta anggur segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fruit Salad'),
    name: 'Fruit Salad',
    category: 'Fortunate Food',
    price: 50000,
    image: '/assets/menu/fortunate-food/fruit-salad.jpg',
    description:
      'Salad buah segar aneka potongan melon, apel, pepaya, stroberi, dan anggur berbalut saus krim lembut, kismis, almond, dan biji labu.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Gluten Sauce'),
    name: 'Gluten Sauce',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/gluten-sauce.jpg',
    description:
      'Irisan rolade gluten empuk disiram saus cokelat gurih lada hitam berhias biji wijen sangrai serta lalapan selada, timun, dan tomat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Gluten Sweet Sour'),
    name: 'Gluten Sweet Sour',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/gluten-sweet-sour.jpg',
    description:
      'Olahan protein gluten nabati dimasak saus asam manis segar bersama potongan nanas, paprika merah hijau, jamur kuping, dan kacang mede.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Herbal Tofuskin'),
    name: 'Herbal Tofuskin',
    category: 'Fortunate Food',
    price: 35000,
    image: '/assets/menu/fortunate-food/herbal-tofuskin.jpg',
    description:
      'Olahan kulit tahu kukus dalam kuah herbal hangat beraroma jahe segar dengan taburan goji berry yang menyehatkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Joyful Pokcoy'),
    name: 'Joyful Pokcoy',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/joyful-pokcoy.jpg',
    description:
      'Pakcoy hijau renyah disiram saus jamur gurih hangat lengkap dengan irisan jamur shiitake, wortel, dan jagung manis pipil.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Longbean Tomyam'),
    name: 'Longbean Tomyam',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/longbean-tomyam.jpg',
    description:
      'Tumis kacang panjang renyah berbalut bumbu sambal tomyum merah pedas asam aromatik dengan taburan biji wijen putih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ngohiong Tofu'),
    name: 'Ngohiong Tofu',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/ngohiong-tofu.jpg',
    description:
      'Irisan rolade tahu ngohiong berbumbu lima rempah yang gurih dan wangi, disajikan bersama acar buah nanas cabai segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Potato Ball'),
    name: 'Potato Ball',
    category: 'Fortunate Food',
    price: 20000,
    image: '/assets/menu/fortunate-food/potato-ball.jpg',
    description:
      'Bola-bola kentang goreng tepung panir renyah berbalut saus mayo pedas manis, disajikan dengan selada, tomat, dan irisan timun segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Salted Nori'),
    name: 'Salted Nori',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/salted-nori.jpg',
    description:
      'Camilan rumput laut nori goreng berlapis tepung renyah bercita rasa gurih asin yang ringan dan cocok dinikmati kapan saja.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spicy Seaweed Tofu'),
    name: 'Spicy Seaweed Tofu',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/spicy-seaweed-tofu.jpg',
    description:
      'Gulungan tahu lapis rumput laut nori goreng gurih dengan siraman sambal merah pedas mantap serta lalapan segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Sweet Marinated Tempe'),
    name: 'Sweet Marinated Tempe',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/sweet-marinated-tempe.jpg',
    description:
      'Tempe bacem berbumbu rempah manis gurih dengan taburan bawang goreng renyah, disajikan bersama selada, timun, dan tomat segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Tempe Chili Sauce'),
    name: 'Tempe Chili Sauce',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/tempe-chili-sauce.jpg',
    description:
      'Potongan tempe goreng renyah disiram sambal merah pedas berwijen sangrai dengan pelengkap selada, timun, dan irisan tomat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Tempe Satay'),
    name: 'Tempe Satay',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/tempe-satay.jpg',
    description:
      'Sate tempe panggang empuk berbalut bumbu kacang kental manis gurih dengan taburan bawang goreng, kerupuk emping, dan lalapan segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Vegetable Salad'),
    name: 'Vegetable Salad',
    category: 'Fortunate Food',
    price: 30000,
    image: '/assets/menu/fortunate-food/vegetable-salad.jpg',
    description:
      'Salad sayuran renyah berisi selada hijau, tomat ceri, kol ungu, dan jagung manis dengan saus wijen creamy, kismis, almond, dan biji labu.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Vegetable With Peanut Sauce'),
    name: 'Vegetable With Peanut Sauce',
    category: 'Fortunate Food',
    price: 25000,
    image: '/assets/menu/fortunate-food/vegetable-with-peanut-sauce.jpg',
    description:
      'Sajian gado-gado sehat berisi sayuran rebus segar, tahu goreng, sate tempe, kerupuk renyah, dan saus kacang kental spesial.',
    isActive: true,
  },

  // === COFFEE (14) ===
  {
    id: slugifyMenuId('Affogato'),
    name: 'Affogato',
    category: 'Coffee',
    price: 40000,
    image: '/assets/menu/coffee/affogato.jpg',
    description:
      'Satu scoop es krim vanilla lembut disiram espresso single shot panas yang kaya aroma dan kontras suhu nikmat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Americano Hot Ice'),
    name: 'Americano Hot Ice',
    category: 'Coffee',
    price: 25000,
    image: '/assets/menu/coffee/americano-hot-ice.jpg',
    description:
      'Ekstraksi espresso house blend murni berpadu air mineral jernih yang ringan, tersedia varian panas (Rp25.000) dan dingin (Rp27.000).',
    isActive: true,
  },
  {
    id: slugifyMenuId('Avo Coffee'),
    name: 'Avo Coffee',
    category: 'Coffee',
    price: 40000,
    image: '/assets/menu/coffee/avo-coffee.jpg',
    description:
      'Jus alpukat segar yang lembut dan creamy berpadu espresso aromatik serta satu scoop es krim vanilla di atasnya.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Caffee Latte'),
    name: 'Caffee Latte',
    category: 'Coffee',
    price: 30000,
    image: '/assets/menu/coffee/caffee-latte.jpg',
    description:
      'Espresso pilihan yang dipadukan bersama susu kedelai dingin creamy dan es batu, menghadirkan rasa kopi seimbang yang lembut.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Cappuccino Hot Ice'),
    name: 'Cappuccino Hot Ice',
    category: 'Coffee',
    price: 30000,
    image: '/assets/menu/coffee/cappuccino-hot-ice.jpg',
    description:
      'Perpaduan klasik espresso kaya crema, susu kedelai hangat, dan foam lembut berhiaskan latte art elegan (tersedia panas & dingin).',
    isActive: true,
  },
  {
    id: slugifyMenuId('Casual Elegant'),
    name: 'Casual Elegant',
    category: 'Coffee',
    price: 25000,
    image: '/assets/menu/coffee/casual-elegant.jpg',
    description:
      'Es batu kopi espresso yang disajikan terpisah bersama sebotol susu kedelai segar dingin untuk rasa kopi yang lembut dan bersih.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Coffee Beer'),
    name: 'Coffee Beer',
    category: 'Coffee',
    price: 35000,
    image: '/assets/menu/coffee/coffee-beer.jpg',
    description:
      'Minuman kopi dingin unik bersoda ringan dengan busa lembut keemasan di atasnya serta hiasan tiga biji kopi sangrai.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Coffee Soy Brown Sugar'),
    name: 'Coffee Soy Brown Sugar',
    category: 'Coffee',
    price: 35000,
    image: '/assets/menu/coffee/coffee-soy-brown-sugar.jpg',
    description:
      'Espresso house blend berpadu susu kedelai segar dan sirup gula aren karamel manis gurih dengan es batu menyegarkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Cold Brew'),
    name: 'Cold Brew',
    category: 'Coffee',
    price: 35000,
    image: '/assets/menu/coffee/cold-brew.jpg',
    description:
      'Kopi seduh dingin metode slow-steep dalam kemasan botol kaca, menghasilkan karakter rasa halus, manis alami, dan rendah keasaman.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Espresso Single'),
    name: 'Espresso Single',
    category: 'Coffee',
    price: 22000,
    image: '/assets/menu/coffee/espresso-single.jpg',
    description:
      'Satu shot espresso murni yang pekat dengan lapisan crema keemasan dan aroma biji kopi panggang yang intens.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Japanese Ice Drip'),
    name: 'Japanese Ice Drip',
    category: 'Coffee',
    price: 30000,
    image: '/assets/menu/coffee/japanese-ice-drip.jpg',
    description:
      'Kopi seduh dingin tetes ala Jepang dengan profil rasa cerah, jernih, dan menyegarkan di atas es batu.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Mix Casual Affogato'),
    name: 'Mix Casual Affogato',
    category: 'Coffee',
    price: 45000,
    image: '/assets/menu/coffee/mix-casual-affogato.jpg',
    description:
      'Sajian es batu kopi dengan satu scoop es krim vanilla, dilengkapi susu kedelai segar dan espresso shot terpisah untuk diracik sesuai selera.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Mochachino'),
    name: 'Mochachino',
    category: 'Coffee',
    price: 30000,
    image: '/assets/menu/coffee/mochachino.jpg',
    description:
      'Perpaduan harmonis espresso, cokelat pekat, dan susu kedelai dingin yang creamy dalam segelas sajian es menyegarkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('V60 200 ml'),
    name: 'V60 200 ml',
    category: 'Coffee',
    price: 25000,
    image: '/assets/menu/coffee/v60-200-ml.jpg',
    description:
      'Seduhan manual pour-over V60 200 ml dalam server kaca yang menonjolkan karakter aroma dan rasa asli biji kopi pilihan.',
    isActive: true,
  },

  // === SOY MILK (5) ===
  {
    id: slugifyMenuId('Choco Lattee'),
    name: 'Choco Lattee',
    category: 'Soy Milk',
    price: 27000,
    image: '/assets/menu/soy-milk/choco-lattee.jpg',
    description:
      'Minuman susu kedelai dingin berpadu cokelat pekat yang creamy dan lembut dengan es batu menyegarkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Chocolate'),
    name: 'Fortunate Chocolate',
    category: 'Soy Milk',
    price: 35000,
    image: '/assets/menu/soy-milk/fortunate-chocolate.jpg',
    description:
      'Racikan cokelat pekat dingin dengan susu kedelai segar dan topping satu scoop es krim cokelat lembut di atasnya.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Coffee'),
    name: 'Fortunate Coffee',
    category: 'Soy Milk',
    price: 35000,
    image: '/assets/menu/soy-milk/fortunate-coffee.jpg',
    description:
      'Perpaduan signature kopi susu kedelai dingin yang creamy dengan topping satu scoop es krim kopi lembut di atasnya.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Matcha Lattee'),
    name: 'Matcha Lattee',
    category: 'Soy Milk',
    price: 27000,
    image: '/assets/menu/soy-milk/matcha-lattee.jpg',
    description:
      'Minuman matcha teh hijau autentik yang halus dan harum berpadu susu kedelai segar serta es batu menyegarkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Taro Lattee'),
    name: 'Taro Lattee',
    category: 'Soy Milk',
    price: 27000,
    image: '/assets/menu/soy-milk/taro-lattee.jpg',
    description:
      'Susu kedelai lembut berpadu rasa taro ubi ungu yang manis creamy dengan warna ungu alami yang menggoda.',
    isActive: true,
  },

  // === ICE CREAM (8) ===
  {
    id: slugifyMenuId('Ice Cream Chocolate'),
    name: 'Ice Cream Chocolate',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-chocolate.jpg',
    description:
      'Es krim cokelat nabati pekat dan lembut disajikan dengan siraman saus cokelat serta taburan irisan kacang almond panggang.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Coffee'),
    name: 'Ice Cream Coffee',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-coffee.jpg',
    description:
      'Es krim rasa kopi aromatik yang creamy berpadu siraman saus cokelat manis dan taburan irisan kacang almond panggang.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Durian'),
    name: 'Ice Cream Durian',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-durian.jpg',
    description:
      'Es krim durian legit beraroma khas dengan siraman saus cokelat dan taburan irisan kacang almond panggang renyah.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Manggo'),
    name: 'Ice Cream Manggo',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-manggo.jpg',
    description:
      'Es krim mangga manis segar berwarna cerah dengan sentuhan saus cokelat dan irisan kacang almond panggang di atasnya.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Matcha'),
    name: 'Ice Cream Matcha',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-matcha.jpg',
    description:
      'Es krim matcha teh hijau Jepang yang lembut dan seimbang berpadu saus cokelat serta taburan irisan almond panggang renyah.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Mint'),
    name: 'Ice Cream Mint',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-mint.jpg',
    description:
      'Es krim mint segar menyejukkan dengan siraman saus cokelat pekat dan taburan irisan kacang almond panggang.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Strawberry'),
    name: 'Ice Cream Strawberry',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-strawberry.jpg',
    description:
      'Es krim stroberi lembut bercita rasa manis asam segar dengan siraman saus cokelat dan taburan irisan almond panggang.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Ice Cream Vanila'),
    name: 'Ice Cream Vanila',
    category: 'Ice Cream',
    price: 15000,
    image: '/assets/menu/ice-cream/ice-cream-vanila.jpg',
    description:
      'Es krim vanilla klasik yang lembut dan wangi disajikan dengan siraman saus cokelat serta taburan irisan almond panggang.',
    isActive: true,
  },

  // === DRINK (17) ===
  {
    id: slugifyMenuId('Apple Beet'),
    name: 'Apple Beet',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/apple-beet.png',
    description:
      'Jus segar perpaduan manis alami buah apel pilihan dan umbi bit kaya antioksidan yang menyehatkan tubuh.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Apple Lemon'),
    name: 'Apple Lemon',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/apple-lemon.png',
    description:
      'Kombinasi jus apel segar yang manis renyah dengan perasan lemon cerah menyegarkan kaya vitamin C.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Avocado Celery Cucumber Lemon'),
    name: 'Avocado Celery Cucumber Lemon',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/avocado-celery-cucumber-lemon.png',
    description:
      'Jus detoks hijau sehat perpaduan alpukat lembut, seledri segar, timun dingin, dan perasan lemon alami.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Avocado Papaya'),
    name: 'Avocado Papaya',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/avocado-papaya.png',
    description:
      'Minuman buah creamy perpaduan alpukat matang lembut dan pepaya manis segar yang baik untuk pencernaan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Blue Pea Tea'),
    name: 'Blue Pea Tea',
    category: 'Drink',
    price: 25000,
    image: '/assets/menu/drink/blue-pea-tea.png',
    description:
      'Es teh bunga telang biru ungu alami bergradasi cantik dengan irisan lemon segar dan daun mint yang menenangkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Carrot Tomato'),
    name: 'Carrot Tomato',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/carrot-tomato.png',
    description:
      'Jus sehat kombinasi wortel manis dan tomat merah segar kaya beta-karoten serta likopen untuk kesegaran harian.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Green Apple Guava Banana'),
    name: 'Green Apple Guava Banana',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/green-apple-guava-banana.png',
    description:
      'Smoothie tropis segar perpaduan apel hijau, jambu biji merah, dan pisang manis yang lembut dan mengenyangkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Green Apple Pineapple Mustard Greens'),
    name: 'Green Apple Pineapple Mustard Greens',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/green-apple-pineapple-mustard-greens.png',
    description:
      'Jus hijau menyegarkan perpaduan apel hijau, nanas manis asam, dan sawi hijau segar kaya serat alami.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Hot Ice Tea'),
    name: 'Hot Ice Tea',
    category: 'Drink',
    price: 8000,
    image: '/assets/menu/drink/hot-ice-tea.png',
    description:
      'Seduhan daun teh pilihan yang harum dan menenangkan, tersedia dalam sajian hangat (Rp8.000) maupun dingin dengan es (Rp10.000).',
    isActive: true,
  },
  {
    id: slugifyMenuId('Lemon Cocktail'),
    name: 'Lemon Cocktail',
    category: 'Drink',
    price: 25000,
    image: '/assets/menu/drink/lemon-cocktail.png',
    description:
      'Mocktail segar perpaduan sari lemon asam cerah, sirup manis seimbang, dan es batu dingin untuk melepas dahaga.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Lemon Tea'),
    name: 'Lemon Tea',
    category: 'Drink',
    price: 12000,
    image: '/assets/menu/drink/lemon-tea.png',
    description:
      'Perpaduan klasik seduhan teh pilihan yang harum dan perasan lemon segar dengan rasa manis asam menyegarkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Lime Mint Cold'),
    name: 'Lime Mint Cold',
    category: 'Drink',
    price: 15000,
    image: '/assets/menu/drink/lime-mint-cold.png',
    description:
      'Minuman dingin jeruk nipis peras segar berpadu daun mint wangi yang sejuk dan menyegarkan tenggorokan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Lime Mint Cold Pitcher'),
    name: 'Lime Mint Cold Pitcher',
    category: 'Drink',
    price: 60000,
    image: '/assets/menu/drink/lime-mint-cold-pitcher.png',
    description:
      'Sajian ukuran pitcher minuman dingin jeruk nipis dan daun mint segar lengkap dengan gelas saji untuk dinikmati bersama.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Papaya Pineapple Lemon'),
    name: 'Papaya Pineapple Lemon',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/papaya-pineapple-lemon.png',
    description:
      'Jus tropis cerah perpaduan manis pepaya, segarnya nanas matang, dan sentuhan asam lemon yang menyehatkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Pineapple Cucumber Soup Leaves'),
    name: 'Pineapple Cucumber Soup Leaves',
    category: 'Drink',
    price: 20000,
    image: '/assets/menu/drink/pineapple-cucumber-soup-leaves.png',
    description:
      'Jus sehat unik berbahan dasar nanas segar, mentimun dingin, dan daun seledri aromatik yang kaya manfaat detoks.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Strawberry Cocktail'),
    name: 'Strawberry Cocktail',
    category: 'Drink',
    price: 27000,
    image: '/assets/menu/drink/strawberry-cocktail.png',
    description:
      'Minuman mocktail stroberi segar dengan rasa manis asam buah berry yang menyegarkan dan warna merah merona.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Strawberry Soy Shake'),
    name: 'Strawberry Soy Shake',
    category: 'Drink',
    price: 28000,
    image: '/assets/menu/drink/strawberry-soy-shake.png',
    description:
      'Kocokan lembut susu kedelai segar berpadu potongan buah stroberi asli yang manis creamy dan menyegarkan.',
    isActive: true,
  },

  // === BREAD (27) ===
  {
    id: slugifyMenuId('Banana Choco Bread'),
    name: 'Banana Choco Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/banana-choco-bread.png',
    description:
      'Roti panggang nabati empuk tanpa susu hewani dan telur dengan isian manis pisang wangi berpadu cokelat leleh.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Beet Bread'),
    name: 'Beet Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/beet-bread.png',
    description:
      'Roti sehat lembut dengan pewarna alami umbi bit merah yang kaya nutrisi serta tekstur empuk memikat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Beet Toast Bread'),
    name: 'Beet Toast Bread',
    category: 'Bread',
    price: 35000,
    image: '/assets/menu/bread/beet-toast-bread.png',
    description:
      'Roti tawar loaf sehat berwarna merah ungu alami dari ekstrak bit segar, lembut untuk sarapan atau roti panggang.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Black Sesame Bread'),
    name: 'Black Sesame Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/black-sesame-bread.png',
    description:
      'Roti lembut beraroma kacang wijen hitam panggang yang gurih aromatik dan kaya serat alami.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Blue Pea Toast Bread'),
    name: 'Blue Pea Toast Bread',
    category: 'Bread',
    price: 35000,
    image: '/assets/menu/bread/blue-pea-toast-bread.png',
    description:
      'Roti tawar loaf unik berwarna biru alami bunga telang dengan tekstur empuk lembut dan bebas bahan pengawet.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Cheese Bread'),
    name: 'Cheese Bread',
    category: 'Bread',
    price: 17000,
    image: '/assets/menu/bread/cheese-bread.png',
    description:
      'Roti panggang lembut dengan isian serta taburan keju nabati gurih keemasan yang nikmat disantap hangat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Choco Almond Bread'),
    name: 'Choco Almond Bread',
    category: 'Bread',
    price: 17000,
    image: '/assets/menu/bread/choco-almond-bread.png',
    description:
      'Roti cokelat lembut berbalut cokelat pekat dan taburan irisan kacang almond panggang renyah yang harum.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Chocolate Bread'),
    name: 'Chocolate Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/chocolate-bread.png',
    description:
      'Roti manis klasik bertekstur empuk berisi pasta cokelat lembut kaya rasa untuk teman minum kopi atau teh.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Classic Brown Sugar Bread'),
    name: 'Classic Brown Sugar Bread',
    category: 'Bread',
    price: 25000,
    image: '/assets/menu/bread/classic-brown-sugar-bread.png',
    description:
      'Roti klasik beraroma karamel gula aren alami dengan cita rasa manis lembut yang hangat dan autentik.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Classic Pumkin Bread'),
    name: 'Classic Pumkin Bread',
    category: 'Bread',
    price: 25000,
    image: '/assets/menu/bread/classic-pumkin-bread.png',
    description:
      'Roti klasik berbahan labu kuning alami dengan tekstur empuk lembut serta rasa manis gurih yang seimbang.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Coconut Bread'),
    name: 'Coconut Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/coconut-bread.png',
    description:
      'Roti empuk harum dengan isian parutan kelapa manis gurih khas Fortunate yang lembut di setiap gigitan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Coffee Bread 12K'),
    name: 'Coffee Bread 12K',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/coffee-bread-12k.png',
    description:
      'Roti panggang berbalut lapisan kopi renyah aromatik di bagian luar dengan tekstur roti lembut di dalam.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Coffee Bread 17K'),
    name: 'Coffee Bread 17K',
    category: 'Bread',
    price: 17000,
    image: '/assets/menu/bread/coffee-bread-17k.png',
    description:
      'Roti kopi spesial ukuran lebih besar dengan kerak kopi harum renyah dan bagian dalam yang empuk lembut.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Curry Bread'),
    name: 'Curry Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/curry-bread.png',
    description:
      'Roti gurih lembut berisi tumisan kari sayuran dan kentang berbumbu rempah hangat yang nikmat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fruit Bread'),
    name: 'Fruit Bread',
    category: 'Bread',
    price: 25000,
    image: '/assets/menu/bread/fruit-bread.png',
    description:
      'Roti sehat padat lembut bertabur aneka potongan buah kering manis alami seperti kismis dan buah pilihan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fruit Stick Bread'),
    name: 'Fruit Stick Bread',
    category: 'Bread',
    price: 18000,
    image: '/assets/menu/bread/fruit-stick-bread.png',
    description:
      'Dua stik roti panggang panjang bertekstur kenyal renyah bertabur kismis dan potongan buah kering manis alami.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Matcha Redbean Bread'),
    name: 'Matcha Redbean Bread',
    category: 'Bread',
    price: 17000,
    image: '/assets/menu/bread/matcha-redbean-bread.png',
    description:
      'Roti kepang matcha teh hijau harum dengan isian pasta kacang merah manis dan taburan gula kristal renyah.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Matcha Toast Bread'),
    name: 'Matcha Toast Bread',
    category: 'Bread',
    price: 40000,
    image: '/assets/menu/bread/matcha-toast-bread.png',
    description:
      'Roti tawar loaf premium berbahan teh hijau matcha autentik yang harum dan lembut tanpa pengawet.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Multigrain Toast Bread'),
    name: 'Multigrain Toast Bread',
    category: 'Bread',
    price: 40000,
    image: '/assets/menu/bread/multigrain-toast-bread.png',
    description:
      'Roti tawar loaf sehat kaya serat dengan campuran aneka biji-bijian utuh seperti oat, wijen, dan biji bunga matahari.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Oat Bread'),
    name: 'Oat Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/oat-bread.png',
    description:
      'Roti lembut sehat bertabur serpihan oat utuh panggang yang gurih, ringan, dan kaya serat pangan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Original Toast Bread'),
    name: 'Original Toast Bread',
    category: 'Bread',
    price: 30000,
    image: '/assets/menu/bread/original-toast-bread.png',
    description:
      'Roti tawar loaf original bertekstur empuk berserat halus, bebas telur dan susu hewani untuk sajian sehat keluarga.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Peanut Sesame Bread'),
    name: 'Peanut Sesame Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/peanut-sesame-bread.png',
    description:
      'Roti manis gurih berisi selai kacang panggang yang lembut dengan taburan biji wijen harum di atasnya.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Pineapple Bread'),
    name: 'Pineapple Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/pineapple-bread.png',
    description:
      'Roti lembut dengan isian selai nanas manis asam segar buatan sendiri serta aroma panggangan yang harum.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Pumkin Bread'),
    name: 'Pumkin Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/pumkin-bread.png',
    description:
      'Roti satuan lembut berwarna kuning cerah dari labu kuning alami dengan rasa manis ringan yang menyehatkan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Pumpkin Toast Bread'),
    name: 'Pumpkin Toast Bread',
    category: 'Bread',
    price: 35000,
    image: '/assets/menu/bread/pumpkin-toast-bread.png',
    description:
      'Roti tawar loaf labu kuning bertekstur sangat empuk dengan rasa manis alami labu tanpa tambahan pewarna buatan.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Strawberry Bread'),
    name: 'Strawberry Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/strawberry-bread.png',
    description:
      'Roti lembut berwarna cantik berisi selai stroberi manis segar yang disukai segala usia.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Sweet Potato Bread'),
    name: 'Sweet Potato Bread',
    category: 'Bread',
    price: 12000,
    image: '/assets/menu/bread/sweet-potato-bread.png',
    description:
      'Roti empuk berisi olahan ubi jalar ungu atau kuning yang manis alami, lembut, dan mengenyangkan.',
    isActive: true,
  },

  // === BURGER (3) ===
  {
    id: slugifyMenuId('Fortunate Beet Burger'),
    name: 'Fortunate Beet Burger',
    category: 'Burger',
    price: 25000,
    image: '/assets/menu/burger/fortunate-beet-burger.png',
    description:
      'Burger roti bit merah bertabur wijen berisi patty nabati renyah, selada segar, timun, tomat, dan saus spesial lengkap dengan kentang goreng serta dua cocolan saus.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Original Burger'),
    name: 'Fortunate Original Burger',
    category: 'Burger',
    price: 25000,
    image: '/assets/menu/burger/fortunate-original-burger.png',
    description:
      'Burger klasik roti lembut bertabur wijen berisi patty nabati gurih, selada, irisan tomat, dan saus creamy spesial disajikan bersama kentang goreng renyah.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Pumkin Burger'),
    name: 'Fortunate Pumkin Burger',
    category: 'Burger',
    price: 25000,
    image: '/assets/menu/burger/fortunate-pumkin-burger.png',
    description:
      'Burger roti spesial bertabur wijen dengan isian jamur krispi, tempe, nori, selada segar, timun, dan paprika, disajikan bersama kentang goreng serta dua saus cocolan.',
    isActive: true,
  },

  // === PIZZA (3) ===
  {
    id: slugifyMenuId('Fortunate Cheese Pizza'),
    name: 'Fortunate Cheese Pizza',
    category: 'Pizza',
    price: 50000,
    image: '/assets/menu/pizza/fortunate-cheese-pizza.png',
    description:
      'Pizza kulit tipis panggang renyah berbalut saus tomat dengan taburan melimpah keju nabati leleh, potongan jamur gurih, dan lada hitam aromatik.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Fruit Pizza'),
    name: 'Fortunate Fruit Pizza',
    category: 'Pizza',
    price: 50000,
    image: '/assets/menu/pizza/fortunate-fruit-pizza.png',
    description:
      'Pizza manis unik beroleskan krim putih lembut dengan topping potongan buah naga, stroberi, anggur, kismis, irisan almond panggang, dan biji labu.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Pizza'),
    name: 'Fortunate Pizza',
    category: 'Pizza',
    price: 40000,
    image: '/assets/menu/pizza/fortunate-pizza.png',
    description:
      'Pizza kulit tipis renyah khas Fortunate berbalut saus tomat dengan taburan protein nabati cincang, brokoli segar, jagung manis, paprika, dan keju nabati.',
    isActive: true,
  },

  // === NEW MENU (12) ===
  {
    id: slugifyMenuId('Abalone Veggie Rice'),
    name: 'Abalone Veggie Rice',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/abalone-veggie-rice.png',
    description:
      'Nasi putih hangat bertabur bawang goreng di atas daun pisang bersama jamur abalon goreng renyah, buncis, wortel, jagung muda, kol ungu, timun, tomat, selada, dan sambal pedas.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Bleusian Rice'),
    name: 'Bleusian Rice',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/bleusian-rice.png',
    description:
      'Nasi bunga telang biru alami bertabur wijen hitam dengan tiga pangsit goreng renyah, jamur krispi lapis nori, sambal pedas gurih, lalapan tomat, timun, selada, dan semangkuk kuah kuning hangat.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Cheese Burger'),
    name: 'Cheese Burger',
    category: 'New Menu',
    price: 30000,
    image: '/assets/menu/new-menu/cheese-burger.png',
    description:
      'Burger roti lembut bertabur wijen berisi patty nabati tebal dan lembaran keju nabati gurih meleleh, disajikan bersama kentang goreng renyah serta saus cocolan spesial.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Crispy Abalon'),
    name: 'Crispy Abalon',
    category: 'New Menu',
    price: 20000,
    image: '/assets/menu/new-menu/crispy-abalon.png',
    description:
      'Jamur abalon goreng tepung krispi keemasan yang renyah dan gurih, disajikan bersama sambal merah pedas, irisan timun, tomat, dan daun selada segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Crispy Enori'),
    name: 'Crispy Enori',
    category: 'New Menu',
    price: 20000,
    image: '/assets/menu/new-menu/crispy-enori.png',
    description:
      'Jamur enoki gulung rumput laut nori yang digoreng tepung garing keemasan hingga super renyah, disajikan bersama sambal pedas, selada, timun, dan tomat segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Crunchy Banana'),
    name: 'Fortunate Crunchy Banana',
    category: 'New Menu',
    price: 20000,
    image: '/assets/menu/new-menu/fortunate-crunchy-banana.png',
    description:
      'Lima gulungan pisang goreng kulit lumpia renyah disiram saus cokelat pekat dan taburan parutan keju gurih, berhias buah stroberi dan daun mint segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Gluten Rice'),
    name: 'Fortunate Gluten Rice',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/fortunate-gluten-rice.png',
    description:
      'Nasi putih pulen bertabur wijen hitam dan putih, disajikan bersama olahan gluten saus kecap hitam gurih berwijen serta salad kol ungu, kol putih, wortel saus mayo, dan selada segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Mix Bento'),
    name: 'Fortunate Mix Bento',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/fortunate-mix-bento.png',
    description:
      'Paket bento lengkap berisi nasi putih wijen hitam, olahan protein goreng renyah, kentang goreng, tumis brokoli kembang kol wortel jagung muda, salad buah stroberi krim lembut, dan sambal pedas.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Fortunate Soto Rice'),
    name: 'Fortunate Soto Rice',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/fortunate-soto-rice.png',
    description:
      'Sajian soto kuah santan kuning kaya rempah dengan soun, potongan kentang, wortel, kol, dan bawang goreng, disajikan bersama nasi putih hangat, tempe goreng krispi bersambal kecap, dan jeruk nipis.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Joyful Sandwich Fruit Vegetables'),
    name: 'Joyful Sandwich Fruit Vegetables',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/joyful-sandwich-fruit-vegetables.png',
    description:
      'Roti tawar gandum panggang berisi sayuran segar warna-warni dan saus creamy, disajikan bersama bola salad buah berbalut krim manis lembut bertabur irisan almond di atas selada.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Spicy Mala Noodle'),
    name: 'Spicy Mala Noodle',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/spicy-mala-noodle.png',
    description:
      'Mie berbumbu cabai mala pedas aromatik dengan taburan nori panggang, pangsit lapis nori renyah, protein nabati goreng garing, irisan tomat, dan daun selada segar.',
    isActive: true,
  },
  {
    id: slugifyMenuId('Steamboat Ori Tomyam Spicy Mala Herbal'),
    name: 'Steamboat Ori Tomyam Spicy Mala Herbal',
    category: 'New Menu',
    price: 25000,
    image: '/assets/menu/new-menu/steamboat-ori-tomyam-spicy-mala-herbal.png',
    description:
      'Sajian steamboat panas lengkap berisi soun, tahu putih, jamur enoki, jamur tiram dan shimeji, sawi hijau, brokoli, kembang kol, wortel, jagung muda, dan bumbu mala pilihan (tersedia kuah Ori, Tomyam, Spicy Mala, atau Herbal).',
    isActive: true,
  },
];

export const INITIAL_MENU_DATA: MenuItem[] = [...UPLOADED_MENU_DATA];
