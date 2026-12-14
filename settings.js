/* My Moto Log - THIS FAMILY'S SETTINGS.
   Everything that changes from one family's copy to the next is in this file (the icon label is in manifest.webmanifest).
   The other files are the same for every family, so a fix lands for all of them.
   The only person's name in the app's files is the title's first name below. */
(function (root) {
  root.MML_SETTINGS = {
    family: 'tkm',

    /* the landing page: the letters, drawn as flat black shapes (lettering B, drawn to match this family's own picture) */
    /* the title on the home page: "<name>'s Moto Log", shown from the first open with nothing to type.
       A name typed on a phone (tap the title) is kept on that phone and wins over this one. */
    name: 'Tennyson',
    letters: 'TKM',
    mark: '<svg class="mark" viewBox="0 0 300 100" role="img" aria-label="TKM"><path fill="#0b0b0b" fill-rule="evenodd" d="M10.95 0L103.25 0L103.25 24.3L68.95 24.3L68.95 100L45.55 100L45.55 24.3L10.95 24.3ZM150.95 0L174.35 0L131.85 50.1L174.25 100L151.95 100C146.71 100 140.51 96.26 137.15 92.5L99.35 50.1L137.85 7.3C140.84 3.97 146.48 0 150.95 0ZM183.15 0L207.55 0L236.25 48.5L264.15 0L289.05 0L245.35 78.7L227.85 78.7L207.55 46.3L207.55 100L183.15 100ZM289.05 22.1L289.05 100L265.95 100L265.95 64Z"/></svg>',

    /* the bike line a new log starts with (each phone can edit its own) */
    bike: '2022 KTM 85, small wheel',

    /* the bike maker's name, as used in "{maker}'s manual" and "{maker}'s checklist" */
    maker: 'KTM',

    /* where this copy keeps things on the phone. Every family's copy has its own names,
       so two copies on the same web address never see, change or clear each other's log or files.
       TKM's names are the ones it has used since day one and must never change. */
    storageKey: 'myMotoLog.v1',
    cachePrefix: 'my-moto-log-',
    /* backup files: the file name starts with backupName. A copy loads only its own backups.
       TKM made backups before copies were marked, so TKM alone also takes a backup with no mark. */
    backupName: 'my-moto-log-backup',
    takesUnmarkedBackups: true,
    /* photos: this copy's own photo store on the phone. No other copy uses this name, and it never changes once in use. */
    photoStore: 'my-moto-log-photos',

    /* the service schedule.
       Source: KTM Owner's Manual 2022, 85 SX, Art. no. 3214408en (02/2022),
       chapter 9 "Service schedule", printed pages 31-32. One schedule for both wheel sizes.
       This copy's bike: 85 SX 17/14, small wheel, model code F6001V8.
       every: the smallest hour column with a periodic mark for that item.
       race:  the item also carries the manual's "after every race" mark.
       shop:  the manual's wrench symbol = have an authorized workshop do it.
       page:  printed page in the manual.
       Left out on purpose: one-time first checks, the dealer-only "KTM Dealer.net" entry. */
    schedule: {
    source: "KTM owner's manual 2022 85 SX, Art. no. 3214408en (02/2022), pages 31-32",
    services: [
      { id: "10", hours: 10, name: "10-hour service", covers: ["10", "20", "40"] },
      { id: "20", hours: 20, name: "20-hour service", covers: ["20", "40"] },
      { id: "40", hours: 40, name: "40-hour service", covers: ["40"] }
    ],
    groups: ["Engine", "Brakes", "Wheels and tires", "Frame and suspension", "Chain and controls", "Finish"],
    items: [
      /* every 10 h */
      { t: "Change the spark plug and spark plug connector", every: 10, g: 0, shop: 1, page: 31 },
      { t: "Minor engine service: check the inlet membrane and the clutch. In difficult conditions: change the piston, check the cylinder and Z dimension", every: 10, race: 1, g: 0, shop: 1, page: 32 },

      /* every 20 h */
      { t: "Change the gear oil", every: 20, g: 0, shop: 1, page: 31 },
      { t: "Clean the air filter and air filter box", every: 20, race: 1, g: 0, shop: 1, page: 31 },
      { t: "Check all hoses (fuel, cooling, bleeder, drainage) and sleeves for cracks, leaks and routing", every: 20, race: 1, g: 0, shop: 1, page: 31 },
      { t: "Check the antifreeze and coolant level", every: 20, race: 1, g: 0, page: 31 },
      { t: "Check the idle speed", every: 20, race: 1, g: 0, shop: 1, page: 32 },
      { t: "Intermediate engine service: change the piston, check the cylinder and Z dimension, check the exhaust control", every: 20, g: 0, shop: 1, page: 32 },

      { t: "Check the front brake linings", every: 20, race: 1, g: 1, page: 31 },
      { t: "Check the rear brake linings", every: 20, race: 1, g: 1, page: 31 },
      { t: "Check the brake discs", every: 20, g: 1, page: 31 },
      { t: "Check the brake lines for damage and leakage", every: 20, race: 1, g: 1, page: 31 },
      { t: "Change the foot brake cylinder sealing cup", every: 20, race: 1, g: 1, shop: 1, page: 31 },
      { t: "Check the rear brake fluid level", every: 20, race: 1, g: 1, page: 31 },
      { t: "Check the free travel of the foot brake lever", every: 20, race: 1, g: 1, page: 31 },
      { t: "Check the front brake fluid level", every: 20, race: 1, g: 1, page: 31 },
      { t: "Check the free travel of the hand brake lever", every: 20, race: 1, g: 1, page: 31 },
      { t: "Change the rear brake fluid", every: 20, g: 1, shop: 1, page: 32 },

      { t: "Check the tire condition", every: 20, race: 1, g: 2, page: 31 },
      { t: "Check tire pressure", every: 20, race: 1, g: 2, page: 31 },
      { t: "Check the wheel bearing for play", every: 20, race: 1, g: 2, shop: 1, page: 31 },
      { t: "Check the wheel hubs", every: 20, race: 1, g: 2, shop: 1, page: 31 },
      { t: "Check the rim run-out", every: 20, g: 2, shop: 1, page: 31 },
      { t: "Check the spoke tension", every: 20, race: 1, g: 2, page: 31 },

      { t: "Check the frame", every: 20, race: 1, g: 3, shop: 1, page: 31 },
      { t: "Check the link fork", every: 20, race: 1, g: 3, shop: 1, page: 31 },
      { t: "Check the fork bearing for play", every: 20, g: 3, shop: 1, page: 31 },
      { t: "Check the shock absorber heim joint for play", every: 20, g: 3, shop: 1, page: 31 },
      { t: "Check the steering head bearing play", every: 20, g: 3, page: 31 },

      { t: "Check the chain, rear sprocket, engine sprocket and chain guide", every: 20, race: 1, g: 4, page: 31 },
      { t: "Check the chain tension", every: 20, race: 1, g: 4, page: 31 },
      { t: "Grease all moving parts (hand lever, chain, ...) and check for smooth operation", every: 20, race: 1, g: 4, shop: 1, page: 31 },
      { t: "Check the cables for damage and for routing without kinks", every: 20, race: 1, g: 4, shop: 1, page: 31 },
      { t: "Check that the throttle cables are undamaged, routed without sharp bends, and set correctly", every: 20, race: 1, g: 4, page: 31 },
      { t: "Check the fluid level of the hydraulic clutch", every: 20, race: 1, g: 4, page: 31 },

      { t: "Check the tightness of the easily accessible, safety-relevant screws and nuts", every: 20, race: 1, g: 5, shop: 1, page: 32 },
      { t: "Final check: check the vehicle for operating safety and take a test ride", every: 20, race: 1, g: 5, shop: 1, page: 32 },

      /* every 40 h */
      { t: "Major engine service, engine out: change the connecting rod, conrod bearing and crank pin; check the transmission and shift mechanism; change all engine bearings", every: 40, g: 0, shop: 1, page: 32 },
      { t: "Check/set the carburetor components", every: 40, g: 0, shop: 1, page: 32 },
      { t: "Change the glass fiber yarn filling of the main silencer", every: 40, g: 0, shop: 1, page: 31 },
      { t: "Service the fork", every: 40, g: 3, shop: 1, page: 32 },
      { t: "Perform the shock absorber service", every: 40, g: 3, shop: 1, page: 32 }
    ],
    /* calendar only, no hour interval (page 32) */
    /* specs and the checks before riding: read from this bike's own manual as page pictures, each value with its printed page (STOP-L) */
    specs: {
      source: "KTM owner's manual 2022 85 SX, Art. no. 3214408en (02/2022)",
      rows: [
        { k: "Tire pressure, offroad", v: ["Front 1.0 bar (15 psi)", "Rear 1.0 bar (15 psi)"], p: "118" },
        { k: "Tires, 85 SX 17/14", v: ["Front 70/100 - 17 M/C 40M TT", "Rear 90/100 - 14 M/C 49M TT"], p: "118" },
        { k: "Fuel", v: ["Super unleaded (98 octane)", "ROZ 98 / RON 98 / PON 94"], p: "117, 123", note: "ROZ and RON are the European octane rating; US pumps show PON, a lower number." },
        { k: "Fuel mix", v: ["1:40 with 2-stroke engine oil"], p: "117" },
        { k: "2-stroke oil", v: ["JASO FD, fully synthetic"], p: "122" },
        { k: "Fuel tank", v: ["approx. 5.2 l (1.37 US gal)"], p: "117" },
        { k: "Gear oil", v: ["Engine oil (15W/50)", "0.50 l (0.53 qt.)"], p: "117" },
        { k: "Spark plug", v: ["NGK BR9 ECMVX", "Electrode gap 0.60 mm (0.0236 in)"], p: "114" }
      ]
    },
    before: { page: "26", items: [
      "Check the gear oil level",
      "Check the front brake fluid level",
      "Check the rear brake fluid level",
      "Check the front brake linings",
      "Check the rear brake linings",
      "Check that the brake system is functioning properly",
      "Check the coolant level",
      "Check for chain dirt accumulation",
      "Check the chain, rear sprocket, engine sprocket, and chain guide",
      "Check the chain tension",
      "Check the tire condition",
      "Check tire pressure",
      "Check the spoke tension",
      "Clean the dust boots of the fork legs",
      "Bleed the fork legs",
      "Check the air filter",
      "Check the settings of all controls and ensure that they can be operated smoothly",
      "Check all screws, nuts, and hose clamps regularly for tightness",
      "Check the fuel level"
    ] },
    yearly: [
      "Change the front brake fluid",
      "Change the rear brake fluid",
      "Change the hydraulic clutch fluid",
      "Lubricate the steering head bearing",
      "Check/set the carburetor components"
    ],
    fourYearly: ["Change the coolant"],
    sand: "Riding in sand: change the piston every 10 operating hours."
  }
  };
})(typeof self !== 'undefined' ? self : this);
