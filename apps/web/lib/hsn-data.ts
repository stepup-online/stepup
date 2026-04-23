export type HsnEntry = {
  code: string;
  title: string;
  gstRate: number;
  category: string;
};

export const hsnDirectory: HsnEntry[] = [
  { code: "0101", title: "Live horses, asses, mules and hinnies", gstRate: 0, category: "Agriculture" },
  { code: "0402", title: "Milk and cream, concentrated or sweetened", gstRate: 5, category: "Food" },
  { code: "0713", title: "Dried leguminous vegetables", gstRate: 5, category: "Food" },
  { code: "0901", title: "Coffee, roasted or decaffeinated", gstRate: 5, category: "Food" },
  { code: "1006", title: "Rice", gstRate: 5, category: "Food" },
  { code: "1701", title: "Cane or beet sugar", gstRate: 5, category: "Food" },
  { code: "1905", title: "Bread, pastry, cakes and biscuits", gstRate: 12, category: "Food" },
  { code: "2106", title: "Food preparations not elsewhere specified", gstRate: 18, category: "Food" },
  { code: "2202", title: "Waters and non-alcoholic beverages", gstRate: 12, category: "Food" },
  { code: "2402", title: "Cigars, cheroots, cigarillos and cigarettes", gstRate: 28, category: "Consumer" },
  { code: "2710", title: "Petroleum oils and oils from bituminous minerals", gstRate: 18, category: "Energy" },
  { code: "3004", title: "Medicaments for therapeutic use", gstRate: 12, category: "Healthcare" },
  { code: "3304", title: "Beauty or make-up preparations", gstRate: 18, category: "Consumer" },
  { code: "3401", title: "Soap and organic surface-active products", gstRate: 18, category: "Consumer" },
  { code: "3808", title: "Insecticides, fungicides and herbicides", gstRate: 18, category: "Agriculture" },
  { code: "3917", title: "Tubes, pipes and hoses of plastics", gstRate: 18, category: "Industrial" },
  { code: "3923", title: "Articles for the conveyance or packing of goods", gstRate: 18, category: "Packaging" },
  { code: "4011", title: "New pneumatic tyres, of rubber", gstRate: 28, category: "Automotive" },
  { code: "4202", title: "Trunks, suitcases, handbags and similar containers", gstRate: 18, category: "Consumer" },
  { code: "4820", title: "Registers, account books, notebooks and diaries", gstRate: 12, category: "Stationery" },
  { code: "4901", title: "Printed books, brochures and leaflets", gstRate: 0, category: "Publishing" },
  { code: "5208", title: "Woven fabrics of cotton", gstRate: 5, category: "Textiles" },
  { code: "5407", title: "Woven fabrics of synthetic filament yarn", gstRate: 12, category: "Textiles" },
  { code: "6109", title: "T-shirts, singlets and other vests", gstRate: 5, category: "Textiles" },
  { code: "6203", title: "Men's or boys' suits, ensembles and jackets", gstRate: 12, category: "Textiles" },
  { code: "6403", title: "Footwear with outer soles of rubber or plastics", gstRate: 18, category: "Footwear" },
  { code: "6802", title: "Worked monumental or building stone", gstRate: 18, category: "Construction" },
  { code: "7214", title: "Bars and rods of iron or non-alloy steel", gstRate: 18, category: "Industrial" },
  { code: "7308", title: "Structures and parts of structures of iron or steel", gstRate: 18, category: "Construction" },
  { code: "7318", title: "Screws, bolts, nuts and washers", gstRate: 18, category: "Industrial" },
  { code: "7413", title: "Stranded wire, cables and plaited bands of copper", gstRate: 18, category: "Electrical" },
  { code: "7604", title: "Aluminium bars, rods and profiles", gstRate: 18, category: "Industrial" },
  { code: "8205", title: "Hand tools", gstRate: 18, category: "Industrial" },
  { code: "8414", title: "Air or vacuum pumps and compressors", gstRate: 18, category: "Machinery" },
  { code: "8418", title: "Refrigerators and freezers", gstRate: 18, category: "Appliances" },
  { code: "8421", title: "Filtering or purifying machinery", gstRate: 18, category: "Machinery" },
  { code: "8438", title: "Machinery for preparing food or drink", gstRate: 18, category: "Machinery" },
  { code: "8471", title: "Automatic data processing machines and units", gstRate: 18, category: "Electronics" },
  { code: "8504", title: "Electrical transformers and static converters", gstRate: 18, category: "Electrical" },
  { code: "8507", title: "Electric accumulators and batteries", gstRate: 28, category: "Electrical" },
  { code: "8517", title: "Telephone sets and smartphones", gstRate: 18, category: "Electronics" },
  { code: "8528", title: "Monitors and projectors", gstRate: 18, category: "Electronics" },
  { code: "8536", title: "Electrical switches and connectors", gstRate: 18, category: "Electrical" },
  { code: "8544", title: "Insulated wires and cables", gstRate: 18, category: "Electrical" },
  { code: "8703", title: "Motor cars and other motor vehicles", gstRate: 28, category: "Automotive" },
  { code: "8714", title: "Parts and accessories of vehicles", gstRate: 28, category: "Automotive" },
  { code: "9018", title: "Medical, surgical or dental instruments", gstRate: 12, category: "Healthcare" },
  { code: "9401", title: "Seats and parts thereof", gstRate: 18, category: "Furniture" },
  { code: "9403", title: "Other furniture and parts thereof", gstRate: 18, category: "Furniture" },
  { code: "9983", title: "Professional, technical and business services", gstRate: 18, category: "Services" },
  { code: "9984", title: "Telecommunications, broadcasting and IT services", gstRate: 18, category: "Services" },
  { code: "9985", title: "Support services", gstRate: 18, category: "Services" },
  { code: "9992", title: "Education services", gstRate: 18, category: "Services" },
  { code: "9993", title: "Human health and social care services", gstRate: 18, category: "Services" }
];

export const hsnOptions = hsnDirectory.map((entry) => ({
  value: `${entry.code} — ${entry.title}`,
  code: entry.code,
  title: entry.title,
  gstRate: entry.gstRate
}));

export function findHsnEntry(query: string) {
  const cleaned = query.trim().toLowerCase();
  return (
    hsnDirectory.find((entry) => cleaned.startsWith(entry.code.toLowerCase())) ??
    hsnDirectory.find((entry) => entry.title.toLowerCase().includes(cleaned))
  );
}
