/** Same places as web `tests/googlePlaces.test.js`: both apps must fill the form the same way. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { parsePlaceToAddress, type PlaceAddress, type PlaceDetails } from './parsePlaceToAddress';

const part = (longText: string, ...types: string[]) => ({ longText, shortText: longText, types });
const NIGERIA = { longText: "Nigeria", shortText: "NG", types: ["country", "political"] };
const LAGOS = part("Lagos", "administrative_area_level_1", "political");
const place = (types: string[], formattedAddress: string, ...parts: ReturnType<typeof part>[]): PlaceDetails => ({
  id: "place-1", types, formattedAddress, addressComponents: [...parts, NIGERIA], location: { latitude: 6.6, longitude: 3.35 },
});
const CASES: Array<[string, PlaceDetails, Partial<PlaceAddress>]> = [
  ["44 Allen Avenue", place(["street_address"], "44 Allen Ave, Ikeja, Lagos 101233, Nigeria",
    part("44", "street_number"), part("Allen Avenue", "route"), part("Ikeja", "locality"), LAGOS, part("101233", "postal_code")),
    { streetAddress: "44 Allen Avenue", city: "Ikeja", state: "Lagos", stateCode: "LA", postalCode: "101233", googlePlaceId: "place-1" }],
  ["Anjorin Street", place(["route"], "Anjorin St, Shasha, Lagos, Nigeria",
    part("Anjorin Street", "route"), part("Shasha", "neighborhood"), part("Lagos", "locality"), LAGOS),
    { streetAddress: "Anjorin Street", city: "Shasha", state: "Lagos", postalCode: "" }],
  ["Camberwall Advantage 5", place(["housing_complex", "point_of_interest", "establishment"], "FHGM+4X Lekki, Lagos, Nigeria",
    part("FHGM+4X", "plus_code"), part("Lekki", "locality"), part("Eti-Osa", "administrative_area_level_2"), LAGOS),
    { streetAddress: "Camberwall Advantage 5", city: "Lekki", state: "Lagos", googlePlaceId: "place-1" }],
  ["Ikeja City Mall", place(["shopping_mall", "establishment"], "174/194 Obafemi Awolowo Way, Ikeja, Lagos, Nigeria",
    part("174/194", "street_number"), part("Obafemi Awolowo Way", "route"), part("Ikeja", "locality"), LAGOS),
    { streetAddress: "Ikeja City Mall, 174/194 Obafemi Awolowo Way", city: "Ikeja" }],
  ["Lekki Phase 1", place(["neighborhood", "political"], "Lekki Phase 1, Lekki, Lagos, Nigeria",
    part("Lekki Phase 1", "neighborhood"), part("Lekki", "locality"), LAGOS),
    { streetAddress: "Lekki Phase 1", city: "Lekki", isArea: true, googlePlaceId: "", latitude: 6.6 }],
  ["Ikeja", place(["locality", "political"], "Ikeja, Lagos, Nigeria", part("Ikeja", "locality"), LAGOS),
    { streetAddress: "", city: "Ikeja", isArea: true, googlePlaceId: "" }],
  ["Lagos", place(["administrative_area_level_1", "political"], "Lagos, Nigeria", LAGOS), { streetAddress: "", state: "Lagos", isArea: true }],
  ["7 Aminu Kano Crescent", place(["premise", "street_address"], "7 Aminu Kano Cres, Wuse, Abuja 904101, Nigeria",
    part("7", "street_number"), part("Aminu Kano Crescent", "route"), part("Abuja", "locality"), part("Federal Capital Territory", "administrative_area_level_1")),
    { streetAddress: "7 Aminu Kano Crescent", city: "Abuja", state: "Abuja Federal Capital Territory", stateCode: "FC" }],
  ["7 Kwato Road", place(["street_address"], "7 Kwato Rd, Ungwan Rimi, Kaduna 800221, Kaduna, Nigeria",
    part("7", "street_number"), part("Kwato Road", "route"), part("Ungwan Rimi", "neighborhood"), part("Kaduna", "locality"), part("Kaduna", "administrative_area_level_1"), part("800221", "postal_code")),
    { streetAddress: "7 Kwato Road", city: "Ungwan Rimi", state: "Kaduna", stateCode: "KD", postalCode: "800221" }],
  ["Yinka Falade Street", place(["route"], "Yinka Falade St, Akute, Ogun State, Nigeria",
    part("Yinka Falade Street", "route"), part("Akute", "locality"), part("Ogun State", "administrative_area_level_1")),
    { streetAddress: "Yinka Falade Street", city: "Akute", state: "Ogun", stateCode: "OG" }],
  ["Medina Estate", place(["housing_complex", "establishment"], "Medina Estate, Gbagada, Lagos, Nigeria",
    part("Gbagada", "neighborhood"), part("Lagos", "locality"), LAGOS),
    { streetAddress: "Medina Estate", city: "Gbagada", state: "Lagos", googlePlaceId: "place-1", isArea: false }],
  ["8 Labake Akande Street", place(["street_address"], "8 Labake Akande St, Ifako-Ijaiye, Lagos 101232, Nigeria",
    part("8", "street_number"), part("Labake Akande Street", "route"), part("Ifako-Ijaiye", "locality"), LAGOS, part("101232", "postal_code")),
    { streetAddress: "8 Labake Akande Street", city: "Ifako-Ijaiye", state: "Lagos", postalCode: "101232" }],
];

for (const [title, picked, expected] of CASES) {
  test(`picking "${title}"`, () => {
    const got = parsePlaceToAddress(picked, title);
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(got[key as keyof PlaceAddress], value, key);
    }
  });
}

test("a place with almost no details doesn't break the form", () => {
  const got = parsePlaceToAddress({ id: 'x' });
  assert.deepEqual([got.streetAddress, got.city, got.state, got.latitude], ['', '', '', null]);
});
