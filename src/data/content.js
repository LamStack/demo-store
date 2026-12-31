// Editorial content: reviews, blog posts, FAQ, stores, policies.

const reviewers = [
  ['Maya R.', 'Seattle, WA'], ['Daniel K.', 'Austin, TX'], ['Priya S.', 'Chicago, IL'], ['Tom W.', 'Boulder, CO'],
  ['Elena G.', 'Brooklyn, NY'], ['Sam O.', 'Portland, OR'], ['Hannah L.', 'Minneapolis, MN'], ['Marcus J.', 'Atlanta, GA'],
  ['Aiko T.', 'San Diego, CA'], ['Grace P.', 'Burlington, VT'], ['Luis M.', 'Phoenix, AZ'], ['Nora B.', 'Asheville, NC'],
  ['Jonah F.', 'Madison, WI'], ['Fatima A.', 'Dearborn, MI'], ['Chris D.', 'Denver, CO'], ['Olivia H.', 'Savannah, GA'],
];

const reviewPools = {
  'kitchen-dining': [
    [5, 'Better than I expected', 'Heavy, well-made and looks even better in person than in the photos. We use it every single day and it still looks new.'],
    [5, 'Worth every penny', 'I replaced a cheaper version with this and the difference is obvious. Solid construction and a beautiful finish.'],
    [4, 'Great, slightly smaller than I pictured', 'Quality is excellent. Double-check the dimensions before you order — it was a touch smaller than I imagined, but I still love it.'],
    [5, 'Our new favorite', 'Bought one, then came back for a second as a gift. Packaging was plastic-free and everything arrived perfectly.'],
    [5, 'Dinner-party approved', 'Friends keep asking where it is from. Holds up in the dishwasher with zero issues so far.'],
    [4, 'Lovely but shipping took a week', 'The product itself is five stars. Standard shipping to the East Coast took about seven days.'],
  ],
  'coffee-tea': [
    [5, 'Morning ritual upgraded', 'This has completely changed my mornings. Brews a clean, flavorful cup and looks gorgeous on the counter.'],
    [5, 'Beautiful and functional', 'Feels great in the hand and keeps heat well. You can tell it was made with care.'],
    [4, 'Really good', 'Very happy with it. Took a few tries to dial in my grind size but now it is perfect.'],
    [5, 'Gifted three of these', 'Everyone I have given this to has loved it. It is now my go-to gift for coffee people.'],
    [5, 'Fresh and fast', 'Arrived two days after ordering and the roast date was the same week. Fantastic.'],
    [3, 'Good, not life-changing', 'Nice quality but honestly similar to what I had before. Pretty, though.'],
  ],
  'home-decor': [
    [5, 'Makes the room', 'Instantly made our living room feel warmer. The quality and finish are wonderful.'],
    [5, 'Exactly as pictured', 'Color and texture are exactly like the photos. Packed very carefully, arrived without a scratch.'],
    [4, 'Pretty, a little pricey', 'Gorgeous piece, but I wish it were a bit cheaper. Still glad I bought it.'],
    [5, 'Gift for my sister', 'She loved it. The gift note option was a nice touch.'],
    [5, 'Second purchase', 'Loved the first one so much I bought another for my office.'],
    [4, 'Lovely', 'Really nice. Took a few days longer than estimated but customer service kept me updated.'],
  ],
  'bedding-bath': [
    [5, 'Softest thing I own', 'Gets softer after every wash. I sleep cooler and better. Ordering a second set.'],
    [5, 'Hotel feel at home', 'Thick, plush and dries quickly. Feels much more expensive than it is.'],
    [4, 'Great quality, runs large', 'Excellent material. Sizing runs a bit generous — check the size guide.'],
    [5, 'Worth the splurge', 'I hesitated at the price but it is clearly well made. No pilling after months of use.'],
    [5, 'Color is perfect', 'The color is subtle and goes with everything. Exactly as shown.'],
    [3, 'Wrinkles a lot', 'Very soft but wrinkles more than I expected. I guess that is linen!'],
  ],
  outdoor: [
    [5, 'Took it on a 10-day trip', 'Held up perfectly to daily use on the trail. Light, tough and packs small.'],
    [5, 'Built to last', 'You can feel the quality. Survived a drop on granite with just a tiny scuff.'],
    [4, 'Great gear', 'Does exactly what it says. Wish it came in more colors.'],
    [5, 'Camping essential', 'Now part of my permanent camping kit. Highly recommend.'],
    [5, 'Kids love it', 'Bought for the family and everyone fights over it. Holding up well.'],
    [4, 'Solid', 'Good value for the quality. Instructions could be clearer.'],
  ],
  'bags-accessories': [
    [5, 'Daily carry for a year', 'Used daily for a year and it looks better now than when I got it. Developing a great patina.'],
    [5, 'Beautiful craftsmanship', 'Stitching is perfect and the materials are top notch. Feels like it will last forever.'],
    [4, 'Love it', 'Great product. A bit stiff at first but it breaks in nicely.'],
    [5, 'Perfect gift', 'Got the monogram for my partner. Looked incredibly classy.'],
    [5, 'Holds everything', 'More room than it looks and very comfortable to carry.'],
    [4, 'Very good', 'Quality is great; shipping was quick. Would buy again.'],
  ],
};

const posts = [
  {
    slug: 'how-to-brew-pour-over-coffee',
    title: 'How to Brew Pour-Over Coffee at Home: A Step-by-Step Guide',
    description: 'Ratios, grind size, water temperature and timing: everything you need to brew a clean, sweet cup of pour-over coffee at home.',
    date: '2026-11-18',
    author: 'Jules Moreno',
    authorRole: 'Head Roaster',
    image: '_blog1',
    tags: ['coffee', 'guides'],
    related: ['pour-over-coffee-set', 'ethiopia-yirgacheffe-coffee-beans', 'hand-thrown-ceramic-mug'],
    body: [
      ['p', 'Pour-over is the simplest way to taste what makes a coffee special. With a dripper, a kettle and about four minutes, you control every variable that matters. Here is the method our roasting team uses every morning.'],
      ['h2', 'What you need'],
      ['ul', ['A pour-over dripper and carafe', '22 g of freshly roasted coffee (about 3 tablespoons)', '350 g of filtered water at 200–205°F (93–96°C)', 'A burr grinder and a kitchen scale']],
      ['h2', '1. Start with the right ratio'],
      ['p', 'A 1:16 ratio — one gram of coffee to sixteen grams of water — is a reliable starting point. For a stronger cup move toward 1:15; for something lighter and more tea-like try 1:17.'],
      ['h2', '2. Grind medium-fine'],
      ['p', 'Aim for the texture of coarse sand. If your brew finishes much faster than three minutes and tastes sour, grind finer. If it takes longer than four and a half minutes and tastes bitter, go coarser.'],
      ['h2', '3. Bloom for 45 seconds'],
      ['p', 'Pour about twice the weight of the coffee in water (around 45 g) and give it a gentle swirl. Freshly roasted coffee releases carbon dioxide; letting it escape helps the water extract evenly.'],
      ['h2', '4. Pour in slow spirals'],
      ['p', 'Pour the rest of the water in steady, slow spirals from the center outward, avoiding the very edge of the filter. Aim to have all of the water in by 2:30 and the bed fully drained by about 3:30.'],
      ['h2', '5. Taste and adjust'],
      ['p', 'Change one thing at a time. Grind size has the biggest effect, followed by ratio and water temperature. Keep notes, and within a week you will be brewing your best coffee ever.'],
    ],
  },
  {
    slug: 'linen-bedding-care-guide',
    title: 'Linen Bedding Care: How to Wash, Dry and Keep It Soft for Years',
    description: 'A practical guide to washing, drying and storing linen bedding so it stays soft, breathable and beautiful for a decade or more.',
    date: '2026-10-30',
    author: 'Ana Ferreira',
    authorRole: 'Textiles Buyer',
    image: '_blog2',
    tags: ['bedding', 'care guides'],
    related: ['stonewashed-linen-duvet-cover', 'linen-table-napkins', 'merino-wool-throw-blanket'],
    body: [
      ['p', 'Good linen gets better with age. Flax fibers are long and strong, and every wash relaxes them a little more. Treat them right and your bedding will outlast several cotton sets.'],
      ['h2', 'Washing'],
      ['ul', ['Wash in cold or lukewarm water (up to 104°F / 40°C) on a gentle cycle', 'Use a mild, pH-neutral detergent and skip the bleach', 'Do not overload the machine — linen needs room to move', 'Skip fabric softener; it coats the fibers and reduces breathability']],
      ['h2', 'Drying'],
      ['p', 'Line-drying is best, but tumble drying on low is fine. Remove pieces while they are still slightly damp and shake them out to reduce wrinkles. Over-drying is the main cause of stiff linen.'],
      ['h2', 'To iron or not to iron'],
      ['p', 'Most people love the relaxed, rumpled look of stonewashed linen. If you prefer it crisp, iron on medium heat while still slightly damp.'],
      ['h2', 'Storage'],
      ['p', 'Store linen in a cool, dry, ventilated place — a cotton storage bag is ideal. Avoid plastic, which traps moisture.'],
    ],
  },
  {
    slug: 'weekend-camping-checklist',
    title: 'The Weekend Camping Checklist: What to Pack for Two Nights Outdoors',
    description: 'Our tested weekend camping checklist covering shelter, sleep, kitchen, clothing and small extras that make a trip comfortable.',
    date: '2026-09-12',
    author: 'Ben Okafor',
    authorRole: 'Outdoor Gear Lead',
    image: '_blog3',
    tags: ['outdoor', 'checklists'],
    related: ['packable-camping-hammock', 'enamel-camp-mug', 'insulated-steel-water-bottle', 'cast-iron-skillet'],
    body: [
      ['p', 'A great weekend outside starts with packing the right things — and leaving the rest at home. This is the checklist our team uses for car camping trips in the Pacific Northwest.'],
      ['h2', 'Shelter & sleep'],
      ['ul', ['Tent with footprint and stakes', 'Sleeping bag rated 10°F below the forecast low', 'Sleeping pad', 'A hammock for afternoon naps']],
      ['h2', 'Camp kitchen'],
      ['ul', ['Two-burner stove and fuel', 'A 10" cast iron skillet', 'Enamel mugs and plates', 'Insulated bottles for water and coffee', 'Biodegradable soap and a small basin']],
      ['h2', 'Clothing'],
      ['p', 'Pack layers: a moisture-wicking base, an insulating mid-layer, a waterproof shell and a warm hat for evenings. Even in summer, mountain nights get cold.'],
      ['h2', 'Leave no trace'],
      ['p', 'Pack out everything you pack in, keep fires small and in established rings, and leave your site better than you found it.'],
    ],
  },
  {
    slug: 'low-light-houseplants',
    title: '7 Low-Light Houseplants That Are Almost Impossible to Kill',
    description: 'Seven forgiving houseplants that thrive in low light, plus tips on watering, potting and choosing the right planter.',
    date: '2026-08-04',
    author: 'Iris Chen',
    authorRole: 'Home Editor',
    image: '_blog4',
    tags: ['home', 'plants'],
    related: ['terracotta-planter', 'hand-woven-wall-basket'],
    body: [
      ['p', 'Not every room gets bright sun, and that is fine. These seven plants tolerate low light and occasional neglect, making them perfect for north-facing rooms, offices and first-time plant owners.'],
      ['h2', 'Our top picks'],
      ['ol', ['Snake plant (Sansevieria)', 'ZZ plant (Zamioculcas zamiifolia)', 'Pothos', 'Cast iron plant (Aspidistra)', 'Peace lily', 'Philodendron heartleaf', 'Chinese evergreen (Aglaonema)']],
      ['h2', 'Why terracotta helps'],
      ['p', 'Low-light plants use less water, which makes overwatering the most common problem. Unglazed terracotta wicks away excess moisture and lets roots breathe. Always choose a pot with a drainage hole.'],
      ['h2', 'Watering rule of thumb'],
      ['p', 'Water when the top two inches of soil are dry, then water thoroughly until it drains from the bottom. In winter, most of these plants need water only every two to four weeks.'],
    ],
  },
];

const faqs = [
  {
    group: 'Orders & payment',
    items: [
      ['Is this a real store?', 'No. Harbor & Pine is a demo storefront used for testing integrations and widgets. Products, prices and reviews are illustrative, no payments are taken and no orders are shipped.'],
      ['Which payment methods do you accept?', 'In a live store we would accept Visa, Mastercard, American Express, Discover, PayPal, Apple Pay, Google Pay and Shop Pay. This demo store does not collect or process payment details.'],
      ['Can I change or cancel my order?', 'Orders can be changed or cancelled within 1 hour of being placed. After that they enter fulfillment and can be returned once delivered.'],
      ['Do you offer gift wrapping?', 'Yes — add gift wrap for $5 per order at checkout and include a free personalized note.'],
      ['How do I use a promo code?', 'Enter your code in the cart or at checkout. Try WELCOME10, PINE20, TAKE15 or FREESHIP in this demo.'],
    ],
  },
  {
    group: 'Shipping & delivery',
    items: [
      ['How much is shipping?', 'Standard shipping is $6.95 and free on orders over $75 within the contiguous US. Express (2–3 business days) is $14.95 and next-business-day delivery is $24.95.'],
      ['How long will my order take?', 'Orders placed before 1pm PT ship the same business day. Standard delivery takes 4–7 business days.'],
      ['Do you ship internationally?', 'We ship to Canada, the UK, the EU, Australia and Japan. Duties and taxes are calculated at checkout so there are no surprises on delivery.'],
      ['How do I track my order?', 'You will receive a tracking link by email as soon as your order ships. You can also use our Track Order page with your order number and email address.'],
    ],
  },
  {
    group: 'Returns & exchanges',
    items: [
      ['What is your return policy?', 'Unused items in their original condition can be returned within 30 days of delivery for a full refund. Return shipping is free for US orders.'],
      ['How do I start a return?', 'Visit our Shipping & Returns page or contact support with your order number. We will email you a prepaid label.'],
      ['Which items cannot be returned?', 'Gift cards, personalized/monogrammed items and opened coffee cannot be returned unless they arrive damaged or defective.'],
    ],
  },
  {
    group: 'Products & care',
    items: [
      ['Are your products sustainably made?', 'We work with independent workshops, prioritize natural and certified materials (FSC®, OEKO-TEX®, GOTS, ZQ) and ship in plastic-free packaging.'],
      ['What is the 5-year repair promise?', 'If a bag or leather item fails due to normal use within 5 years, we will repair or replace it free of charge.'],
      ['Do you restock sold-out items?', 'Most items are restocked within 4–6 weeks. Use the "Notify me" button on any sold-out product to get an email when it is back.'],
    ],
  },
];

const stores = [
  {
    name: 'Harbor & Pine — Pearl District Flagship',
    street: '1120 NW Couch St',
    city: 'Portland', region: 'OR', postal: '97209',
    phone: '(503) 555-0142', phoneIntl: '+1-503-555-0142',
    lat: 45.5236, lng: -122.6830,
    hours: [['Mo-Sa', '10:00', '19:00'], ['Su', '11:00', '17:00']],
    hoursText: 'Mon–Sat 10am–7pm · Sun 11am–5pm',
    services: ['In-store pickup', 'Free monogramming', 'Coffee tasting bar', 'Gift wrapping'],
  },
  {
    name: 'Harbor & Pine — Ballard',
    street: '5300 Ballard Ave NW',
    city: 'Seattle', region: 'WA', postal: '98107',
    phone: '(206) 555-0187', phoneIntl: '+1-206-555-0187',
    lat: 47.6668, lng: -122.3838,
    hours: [['Mo-Sa', '10:00', '18:00'], ['Su', '11:00', '17:00']],
    hoursText: 'Mon–Sat 10am–6pm · Sun 11am–5pm',
    services: ['In-store pickup', 'Returns & exchanges', 'Gift wrapping'],
  },
  {
    name: 'Harbor & Pine — Hayes Valley',
    street: '450 Hayes St',
    city: 'San Francisco', region: 'CA', postal: '94102',
    phone: '(415) 555-0119', phoneIntl: '+1-415-555-0119',
    lat: 37.7765, lng: -122.4241,
    hours: [['Mo-Sa', '11:00', '19:00'], ['Su', '11:00', '18:00']],
    hoursText: 'Mon–Sat 11am–7pm · Sun 11am–6pm',
    services: ['In-store pickup', 'Returns & exchanges'],
  },
];

const sizeGuides = {
  robe: {
    title: 'Bathrobe size guide',
    head: ['Size', 'Chest (in)', 'Length (in)', 'Sleeve (in)', 'US clothing size'],
    rows: [
      ['XS/S', '34–38', '45', '31', '0–8 / XS–S'],
      ['M/L', '39–44', '47', '33', '10–16 / M–L'],
      ['XL/XXL', '45–52', '49', '35', '18+ / XL–XXL'],
    ],
    note: 'Measure around the fullest part of your chest. If you are between sizes, size up for a roomier fit.',
  },
};

const testimonials = [
  ['“The best online shopping experience I have had in years — beautiful products and real humans answering emails.”', 'Rachel T., verified customer'],
  ['“My cast iron skillet is three years old and I use it every day. Built to last, like they say.”', 'Owen P., verified customer'],
  ['“Thoughtful packaging, no plastic, and the mug I ordered was signed by the potter. Lovely touch.”', 'Mina K., verified customer'],
];

module.exports = { reviewers, reviewPools, posts, faqs, stores, sizeGuides, testimonials };
