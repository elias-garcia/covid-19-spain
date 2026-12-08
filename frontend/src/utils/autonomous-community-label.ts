const labels: Record<string, string> = {
  andalucia: "Andalucía",
  aragon: "Aragón",
  asturias: "Asturias",
  baleares: "Illes Balears",
  canarias: "Canarias",
  cantabria: "Cantabria",
  "castilla-la-mancha": "Castilla-La Mancha",
  "castilla-y-leon": "Castilla y León",
  cataluna: "Cataluña",
  ceuta: "Ceuta",
  "c-valenciana": "C. Valenciana",
  extremadura: "Extremadura",
  galicia: "Galicia",
  madrid: "Madrid",
  melilla: "Melilla",
  murcia: "Murcia",
  navarra: "Navarra",
  "pais-vasco": "País Vasco",
  "la-rioja": "La Rioja",
};

export const autonomousCommunityLabel = (name: string): string =>
  labels[name] ?? name;
