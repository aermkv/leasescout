// Current US-market lineup by make (2026 model year), for the intake's make/model pickers.
// Body: suv, car, truck, van. ev: true for battery-electric. Edit freely; "Other" always lets people type a model.
// Direct-sale brands (Tesla, Rivian, Lucid) are left out: they don't negotiate through dealers.
export const MAKES = {
  "Acura": [["Integra","car"],["TLX","car"],["ADX","suv"],["RDX","suv"],["MDX","suv"]],
  "Alfa Romeo": [["Giulia","car"],["Tonale","suv"],["Stelvio","suv"]],
  "Audi": [["A3","car"],["A5","car"],["A6 Sportback e-tron","car",1],["Q3","suv"],["Q4 e-tron","suv",1],["Q5","suv"],["Q5 Sportback","suv"],["Q6 e-tron","suv",1],["Q7","suv"],["Q8","suv"]],
  "BMW": [["2 Series","car"],["3 Series","car"],["4 Series","car"],["5 Series","car"],["7 Series","car"],["i4","car",1],["i5","car",1],["i7","car",1],["X1","suv"],["X2","suv"],["X3","suv"],["X5","suv"],["X6","suv"],["X7","suv"],["iX","suv",1],["XM","suv"]],
  "Buick": [["Envista","suv"],["Encore GX","suv"],["Envision","suv"],["Enclave","suv"]],
  "Cadillac": [["CT4","car"],["CT5","car"],["XT5","suv"],["Optiq","suv",1],["Lyriq","suv",1],["Vistiq","suv",1],["Escalade","suv"],["Escalade IQ","suv",1]],
  "Chevrolet": [["Trax","suv"],["Trailblazer","suv"],["Equinox","suv"],["Equinox EV","suv",1],["Blazer","suv"],["Blazer EV","suv",1],["Traverse","suv"],["Tahoe","suv"],["Suburban","suv"],["Colorado","truck"],["Silverado 1500","truck"],["Silverado EV","truck",1],["Corvette","car"]],
  "Chrysler": [["Pacifica","van"],["Voyager","van"]],
  "Dodge": [["Charger","car"],["Hornet","suv"],["Durango","suv"]],
  "Ford": [["Mustang","car"],["Mustang Mach-E","suv",1],["Bronco Sport","suv"],["Escape","suv"],["Bronco","suv"],["Explorer","suv"],["Expedition","suv"],["Maverick","truck"],["Ranger","truck"],["F-150","truck"],["F-150 Lightning","truck",1]],
  "Genesis": [["G70","car"],["G80","car"],["G90","car"],["GV60","suv",1],["GV70","suv"],["GV80","suv"]],
  "GMC": [["Terrain","suv"],["Acadia","suv"],["Yukon","suv"],["Canyon","truck"],["Sierra 1500","truck"],["Sierra EV","truck",1],["Hummer EV","truck",1]],
  "Honda": [["Civic","car"],["Accord","car"],["HR-V","suv"],["CR-V","suv"],["CR-V Hybrid","suv"],["Passport","suv"],["Pilot","suv"],["Prologue","suv",1],["Odyssey","van"],["Ridgeline","truck"]],
  "Hyundai": [["Elantra","car"],["Sonata","car"],["Ioniq 6","car",1],["Venue","suv"],["Kona","suv"],["Tucson","suv"],["Santa Fe","suv"],["Palisade","suv"],["Ioniq 5","suv",1],["Ioniq 9","suv",1],["Santa Cruz","truck"]],
  "Infiniti": [["QX50","suv"],["QX60","suv"],["QX80","suv"]],
  "Jeep": [["Compass","suv"],["Cherokee","suv"],["Wrangler","suv"],["Grand Cherokee","suv"],["Grand Cherokee L","suv"],["Wagoneer","suv"],["Wagoneer S","suv",1],["Grand Wagoneer","suv"],["Gladiator","truck"]],
  "Kia": [["K4","car"],["K5","car"],["Seltos","suv"],["Niro","suv"],["Sportage","suv"],["Sorento","suv"],["Telluride","suv"],["EV6","suv",1],["EV9","suv",1],["Carnival","van"]],
  "Land Rover": [["Defender","suv"],["Discovery Sport","suv"],["Discovery","suv"],["Range Rover Evoque","suv"],["Range Rover Velar","suv"],["Range Rover Sport","suv"],["Range Rover","suv"]],
  "Lexus": [["IS","car"],["ES","car"],["UX 300h","suv"],["NX","suv"],["RX","suv"],["RZ","suv",1],["TX","suv"],["GX","suv"],["LX","suv"]],
  "Lincoln": [["Corsair","suv"],["Nautilus","suv"],["Aviator","suv"],["Navigator","suv"]],
  "Mazda": [["Mazda3","car"],["MX-5 Miata","car"],["CX-30","suv"],["CX-5","suv"],["CX-50","suv"],["CX-70","suv"],["CX-90","suv"]],
  "Mercedes-Benz": [["CLA","car"],["C-Class","car"],["E-Class","car"],["S-Class","car"],["EQE","car",1],["EQS","car",1],["GLA","suv"],["GLB","suv"],["GLC","suv"],["GLC Coupe","suv"],["GLE","suv"],["GLE Coupe","suv"],["GLS","suv"],["G-Class","suv"],["EQB","suv",1],["EQE SUV","suv",1],["EQS SUV","suv",1]],
  "MINI": [["Cooper","car"],["Countryman","suv"]],
  "Mitsubishi": [["Eclipse Cross","suv"],["Outlander Sport","suv"],["Outlander","suv"]],
  "Nissan": [["Sentra","car"],["Altima","car"],["Leaf","car",1],["Kicks","suv"],["Rogue","suv"],["Murano","suv"],["Pathfinder","suv"],["Armada","suv"],["Ariya","suv",1],["Frontier","truck"]],
  "Polestar": [["Polestar 2","car",1],["Polestar 3","suv",1],["Polestar 4","suv",1]],
  "Porsche": [["718","car"],["911","car"],["Panamera","car"],["Taycan","car",1],["Macan","suv",1],["Cayenne","suv"]],
  "Ram": [["1500","truck"],["2500","truck"]],
  "Subaru": [["Impreza","car"],["WRX","car"],["BRZ","car"],["Crosstrek","suv"],["Forester","suv"],["Outback","suv"],["Ascent","suv"],["Solterra","suv",1]],
  "Toyota": [["Corolla","car"],["Camry","car"],["Prius","car"],["Crown","car"],["GR86","car"],["Corolla Cross","suv"],["RAV4","suv"],["bZ","suv",1],["Crown Signia","suv"],["Grand Highlander","suv"],["4Runner","suv"],["Sequoia","suv"],["Land Cruiser","suv"],["Sienna","van"],["Tacoma","truck"],["Tundra","truck"]],
  "Volkswagen": [["Jetta","car"],["Golf GTI","car"],["Taos","suv"],["Tiguan","suv"],["Atlas Cross Sport","suv"],["Atlas","suv"],["ID.4","suv",1],["ID. Buzz","van",1]],
  "Volvo": [["XC40","suv"],["EX30","suv",1],["XC60","suv"],["XC90","suv"],["EX90","suv",1],["V60 Cross Country","car"]]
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
