/** Coordinates of common cities, so the route map works without typing lat/lng by hand. */
export const CITY_COORDS: Record<string, [number, number]> = {
  faisalabad: [31.4504, 73.135], lahore: [31.5204, 74.3587], karachi: [24.8607, 67.0011], islamabad: [33.6844, 73.0479],
  rawalpindi: [33.5651, 73.0169], multan: [30.1575, 71.5249], sialkot: [32.4945, 74.5229], gujranwala: [32.1877, 74.1945],
  sargodha: [32.0836, 72.6711], peshawar: [34.0151, 71.5249], hyderabad: [25.396, 68.3578], sahiwal: [30.6682, 73.1114],
  jhang: [31.2681, 72.3181], sheikhupura: [31.7167, 73.985], quetta: [30.1798, 66.975], bahawalpur: [29.3956, 71.6836],
  sukkur: [27.7052, 68.8574], okara: [30.8138, 73.4534], kasur: [31.1187, 74.4507], gujrat: [32.5731, 74.1005],
};

export function coordsFor(city?: string | null): [number, number] | null {
  if (!city) return null;
  const key = city.toLowerCase().split(/[ ,]/)[0];
  return CITY_COORDS[key] ?? null;
}
