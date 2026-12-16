// US-market lineup by make (2026–2027 model years; checked against NHTSA vPIC registrations, Dec 2026), for the intake's make/model pickers.
// Body: suv, car, truck, van. ev: true for battery-electric. Edit freely; "Other" always lets people type a model.
// Direct-sale brands (Tesla, Rivian, Lucid) are left out: they don't negotiate through dealers.
export const MAKES = {
  "Acura": [["Integra","car"],["TLX","car"],["ADX","suv"],["RDX","suv"],["MDX","suv"]],
  "Alfa Romeo": [["Giulia","car"],["Tonale","suv"],["Stelvio","suv"]],
  "Audi": [["A3","car"],["A5","car"],["A6 Sportback e-tron","car",1],["Q3","suv"],["Q4 e-tron","suv",1],["Q5","suv"],["Q5 Sportback","suv"],["Q6 e-tron","suv",1],["Q7","suv"],["Q8","suv"],["A6","car"],["A8","car"],["e-tron GT","car",1],["Q9","suv"]],
  "BMW": [["2 Series","car"],["3 Series","car"],["4 Series","car"],["5 Series","car"],["7 Series","car"],["i4","car",1],["i5","car",1],["i7","car",1],["X1","suv"],["X2","suv"],["X3","suv"],["X5","suv"],["X6","suv"],["X7","suv"],["iX","suv",1],["XM","suv"],["8 Series","car"],["Z4","car"],["iX3","suv",1]],
  "Buick": [["Envista","suv"],["Encore GX","suv"],["Envision","suv"],["Enclave","suv"]],
  "Cadillac": [["CT4","car"],["CT5","car"],["XT5","suv"],["Optiq","suv",1],["Lyriq","suv",1],["Vistiq","suv",1],["Escalade","suv"],["Escalade IQ","suv",1]],
  "Chevrolet": [["Trax","suv"],["Trailblazer","suv"],["Equinox","suv"],["Equinox EV","suv",1],["Blazer","suv"],["Blazer EV","suv",1],["Traverse","suv"],["Tahoe","suv"],["Suburban","suv"],["Colorado","truck"],["Silverado 1500","truck"],["Silverado EV","truck",1],["Corvette","car"],["Bolt","car",1]],
  "Chrysler": [["Pacifica","van"],["Voyager","van"]],
  "Dodge": [["Charger","car"],["Hornet","suv"],["Durango","suv"]],
  "Ford": [["Mustang","car"],["Mustang Mach-E","suv",1],["Bronco Sport","suv"],["Escape","suv"],["Bronco","suv"],["Explorer","suv"],["Expedition","suv"],["Maverick","truck"],["Ranger","truck"],["F-150","truck"],["F-150 Lightning","truck",1]],
  "Genesis": [["G70","car"],["G80","car"],["G90","car"],["GV60","suv",1],["GV70","suv"],["GV80","suv"]],
  "GMC": [["Terrain","suv"],["Acadia","suv"],["Yukon","suv"],["Canyon","truck"],["Sierra 1500","truck"],["Sierra EV","truck",1],["Hummer EV","truck",1]],
  "Honda": [["Civic","car"],["Accord","car"],["HR-V","suv"],["CR-V","suv"],["CR-V Hybrid","suv"],["Passport","suv"],["Pilot","suv"],["Prologue","suv",1],["Odyssey","van"],["Ridgeline","truck"],["Prelude","car"],["Civic Type R","car"]],
  "Hyundai": [["Elantra","car"],["Sonata","car"],["Ioniq 6","car",1],["Venue","suv"],["Kona","suv"],["Tucson","suv"],["Santa Fe","suv"],["Palisade","suv"],["Ioniq 5","suv",1],["Ioniq 9","suv",1],["Santa Cruz","truck"]],
  "Infiniti": [["QX50","suv"],["QX60","suv"],["QX80","suv"],["QX65","suv"]],
  "Jeep": [["Compass","suv"],["Cherokee","suv"],["Wrangler","suv"],["Grand Cherokee","suv"],["Grand Cherokee L","suv"],["Wagoneer","suv"],["Wagoneer S","suv",1],["Grand Wagoneer","suv"],["Gladiator","truck"],["Recon","suv",1],["Grand Wagoneer L","suv"]],
  "Kia": [["K4","car"],["K5","car"],["Seltos","suv"],["Niro","suv"],["Sportage","suv"],["Sorento","suv"],["Telluride","suv"],["EV6","suv",1],["EV9","suv",1],["Carnival","van"],["EV3","suv",1]],
  "Land Rover": [["Defender","suv"],["Discovery Sport","suv"],["Discovery","suv"],["Range Rover Evoque","suv"],["Range Rover Velar","suv"],["Range Rover Sport","suv"],["Range Rover","suv"]],
  "Lexus": [["IS","car"],["ES","car"],["UX 300h","suv"],["NX","suv"],["RX","suv"],["RZ","suv",1],["TX","suv"],["GX","suv"],["LX","suv"],["LC","car"],["LS","car"],["TZ","suv",1]],
  "Lincoln": [["Corsair","suv"],["Nautilus","suv"],["Aviator","suv"],["Navigator","suv"]],
  "Mazda": [["Mazda3","car"],["MX-5 Miata","car"],["CX-30","suv"],["CX-5","suv"],["CX-50","suv"],["CX-70","suv"],["CX-90","suv"]],
  "Mercedes-Benz": [["CLA","car"],["C-Class","car"],["E-Class","car"],["S-Class","car"],["EQE","car",1],["EQS","car",1],["GLA","suv"],["GLB","suv"],["GLC","suv"],["GLC Coupe","suv"],["GLE","suv"],["GLE Coupe","suv"],["GLS","suv"],["G-Class","suv"],["EQB","suv",1],["EQE SUV","suv",1],["EQS SUV","suv",1],["CLE","car"],["SL","car"],["AMG GT","car"]],
  "MINI": [["Cooper","car"],["Countryman","suv"]],
  "Mitsubishi": [["Eclipse Cross","suv"],["Outlander Sport","suv"],["Outlander","suv"]],
  "Nissan": [["Sentra","car"],["Altima","car"],["Leaf","car",1],["Kicks","suv"],["Rogue","suv"],["Murano","suv"],["Pathfinder","suv"],["Armada","suv"],["Ariya","suv",1],["Frontier","truck"],["Z","car"]],
  "Polestar": [["Polestar 2","car",1],["Polestar 3","suv",1],["Polestar 4","suv",1]],
  "Porsche": [["718","car"],["911","car"],["Panamera","car"],["Taycan","car",1],["Macan","suv",1],["Cayenne","suv"]],
  "Ram": [["1500","truck"],["2500","truck"]],
  "Subaru": [["Impreza","car"],["WRX","car"],["BRZ","car"],["Crosstrek","suv"],["Forester","suv"],["Outback","suv"],["Ascent","suv"],["Solterra","suv",1],["Trailseeker","suv",1],["Uncharted","suv",1]],
  "Toyota": [["Corolla","car"],["Camry","car"],["Prius","car"],["Crown","car"],["GR86","car"],["Corolla Cross","suv"],["RAV4","suv"],["bZ","suv",1],["Crown Signia","suv"],["Grand Highlander","suv"],["4Runner","suv"],["Sequoia","suv"],["Land Cruiser","suv"],["Sienna","van"],["Tacoma","truck"],["Tundra","truck"],["Highlander","suv"],["C-HR","suv",1],["RAV4 Plug-in Hybrid","suv"],["Prius Plug-in Hybrid","car"],["GR Supra","car"],["GR Corolla","car"],["bZ Woodland","suv",1]],
  "Volkswagen": [["Jetta","car"],["Golf GTI","car"],["Taos","suv"],["Tiguan","suv"],["Atlas Cross Sport","suv"],["Atlas","suv"],["ID.4","suv",1],["ID. Buzz","van",1],["Golf R","car"],["Jetta GLI","car"]],
  "Volvo": [["XC40","suv"],["EX30","suv",1],["XC60","suv"],["XC90","suv"],["EX90","suv",1],["V60 Cross Country","car"],["EX40","suv",1],["EC40","suv",1],["S90","car"],["V90 Cross Country","car"],["EX60","suv",1]]
};

// Photos for models we have shots of (Wikimedia Commons, CC BY-SA 4.0, colour-graded).
export const PHOTOS = {
  "Lexus|UX 300h": { src: "/assets/img/ux.jpg", credit: "Alexander Migl" },
  "Mercedes-Benz|GLC": { src: "/assets/img/glc2.jpg", credit: "Damian B Oh" },
  "Honda|CR-V Hybrid": { src: "/assets/img/crv.jpg", credit: "Dinkun Chen" },
  "Honda|CR-V": { src: "/assets/img/crv.jpg", credit: "Dinkun Chen" },
  "BMW|X3": { src: "/assets/img/x3.jpg", credit: "Alexander-93" },
  "Audi|Q5": { src: "/assets/img/q5.jpg", credit: "Alexander Migl" }
};

export const FEATURES = ["360° camera", "Real leather", "AWD", "Heated seats", "Ventilated seats", "Panoramic roof", "Wireless CarPlay / Android Auto", "Adaptive cruise", "Blind-spot monitor", "Tow hitch", "Third row"];
export const COLORS = [["White", "#ECECEA"], ["Black", "#151618"], ["Grey", "#55585D"], ["Silver", "#A9ADB2"], ["Blue", "#1F3A68"], ["Red", "#8E1E22"], ["Green", "#2F4A3A"], ["Brown / bronze", "#6B4A32"]];

// Lineup status, checked Dec 15 2026 against NHTSA vPIC model-year registrations (2026, 2027).
// "check": not registered for 2026 or 2027; we confirm it's still sold new before contacting dealers.
// "ending": registered for 2026 but not 2027, so likely its last model year. "coming": 2027 only.
export const STATUS = {
  "Acura|TLX": "check", "Dodge|Hornet": "check", "Infiniti|QX50": "check", "Mercedes-Benz|EQB": "check",
  "Porsche|718": "check", "Volkswagen|ID. Buzz": "check", "Ford|F-150 Lightning": "check", "Jeep|Wagoneer": "check",
  "BMW|i4": "ending", "BMW|8 Series": "ending", "BMW|Z4": "ending", "Chrysler|Voyager": "ending", "Hyundai|Ioniq 6": "ending",
  "Mazda|CX-70": "ending", "Mercedes-Benz|EQE": "ending", "Mercedes-Benz|GLA": "ending", "Mercedes-Benz|GLB": "ending",
  "Mitsubishi|Eclipse Cross": "ending", "Volvo|XC40": "ending", "Volvo|V60 Cross Country": "ending", "Volvo|EX40": "ending", "Volvo|EC40": "ending",
  "Audi|Q9": "coming", "BMW|iX3": "coming", "Chevrolet|Bolt": "coming", "Infiniti|QX65": "coming", "Kia|EV3": "coming",
  "Lexus|TZ": "coming", "Volvo|EX60": "coming"
};
export const STATUS_NOTE = {
  check: "Not registered for the 2026 or 2027 model year. We'll confirm it's still sold new before asking dealers; leftover and used ones may still be out there.",
  ending: "2026 looks like its last model year, so new ones may be leftover stock. Often a good time to negotiate.",
  coming: "New for 2027. Dealers may only take orders or have limited stock at first."
};
