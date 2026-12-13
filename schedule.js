/* My Moto Log - service schedule.
   Source: KTM Owner's Manual 2022, 85 SX, Art. no. 3214408en (02/2022),
   chapter 9 "Service schedule", printed pages 31-32. Model: 85 SX 17/14 (F6001V8).
   every: the smallest hour column with a periodic mark for that item.
   race:  the item also carries KTM's "after every race" mark.
   shop:  KTM's wrench symbol = have an authorized workshop do it.
   page:  printed page in the manual.
   Left out on purpose: one-time first checks, the dealer-only "KTM Dealer.net" entry. */
window.MML_SCHEDULE = {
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
  yearly: [
    "Change the front brake fluid",
    "Change the rear brake fluid",
    "Change the hydraulic clutch fluid",
    "Lubricate the steering head bearing",
    "Check/set the carburetor components"
  ],
  fourYearly: ["Change the coolant"],
  sand: "Riding in sand: change the piston every 10 operating hours."
};
