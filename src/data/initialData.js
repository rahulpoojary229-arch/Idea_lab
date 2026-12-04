export const INITIAL_JOURNAL_ENTRIES = [
  {
    id: 'entry-1',
    title: 'First 150×150 Pixel Canvas',
    content:
      'Blocked out the chunky mint-green silhouette and pointed ears on a crisp 30×30 grid. Soft pink blush on both cheeks really brings out the calm minimal expression.',
    tag: 'Pixel Art',
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
  },
  {
    id: 'entry-2',
    title: 'Studio Palette Notes',
    content:
      'Paired deep charcoal panels with time-reactive accents while keeping Mint Cat’s signature #B8F2DF coat untouched across every hour of the day.',
    tag: 'Design',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: 'entry-3',
    title: 'Afternoon Sketchbook Idea',
    content:
      'Added a cozy teacup scene and sleepy nap study to the Gallery. Next up: experiment with tiny pixel raindrops along the studio window frame.',
    tag: 'Idea',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
  },
];

export const INITIAL_GALLERY_ITEMS = [
  {
    id: 'art-1',
    title: 'Mint Cat Classic',
    subtitle: '150×150 Reference Portrait',
    variant: 'classic',
    badge: '150×150',
    paletteTag: 'Original Mint',
    description:
      'The signature chunky mint-green pixel cat with small black pixel eyes, tiny mouth, and soft pink cheek blush.',
    liked: true,
    likes: 42,
  },
  {
    id: 'art-2',
    title: 'Sparkle Mood',
    subtitle: 'Happy Pixel Expression',
    variant: 'happy',
    badge: 'Expression',
    paletteTag: 'Joyful Study',
    description:
      'Mint Cat cheering up the studio with curved pixel eyes and tiny floating pixel sparkles.',
    liked: true,
    likes: 31,
  },
  {
    id: 'art-3',
    title: 'Teacup Break',
    subtitle: 'Warm Studio Companion',
    variant: 'teacup',
    badge: 'Cozy Scene',
    paletteTag: 'Tea & Pixels',
    description:
      'A quiet pause beside a steaming pixel teacup on a dark charcoal desk.',
    liked: false,
    likes: 24,
  },
  {
    id: 'art-4',
    title: 'Stargazer Canvas',
    subtitle: 'Twilight Pixel Frame',
    variant: 'stargaze',
    badge: 'Night Sky',
    paletteTag: 'Starlight',
    description:
      'Mint Cat watching distant pixel stars glimmer above the studio horizon.',
    liked: true,
    likes: 38,
  },
  {
    id: 'art-5',
    title: 'Rainy Window',
    subtitle: 'Ambient Droplet Study',
    variant: 'rainy',
    badge: 'Atmosphere',
    paletteTag: 'Soft Rain',
    description:
      'Crisp falling pixel droplets framing the calm mint-green silhouette.',
    liked: false,
    likes: 19,
  },
  {
    id: 'art-6',
    title: 'Catnap Mode',
    subtitle: 'Sleepy Resting Sprite',
    variant: 'sleepy',
    badge: 'Rest State',
    paletteTag: 'Dreamy Zzz',
    description:
      'Peaceful closed pixel eyes with tiny floating Zzz blocks for late-night rest.',
    liked: false,
    likes: 27,
  },
];

export const INITIAL_ACTIVITIES = [
  {
    id: 'act-1',
    type: 'journal',
    text: 'Added note "First 150×150 Pixel Canvas"',
    timestamp: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
  },
  {
    id: 'act-2',
    type: 'gallery',
    text: 'Favourited "Stargazer Canvas" in Gallery',
    timestamp: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
  },
  {
    id: 'act-3',
    type: 'theme',
    text: 'Time-based accent engine synced to local clock',
    timestamp: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
  },
];
