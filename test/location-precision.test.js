const test = require("node:test");
const assert = require("node:assert");
const { getParticipantRows } = require("../server.js");

test("only city-level geocodes become cities; country-level ones get no map point", () => {
  const place = (id, precision, city, region) => ({ id, city, region, country: "Testland", latitude: 1, longitude: 2, precision });
  const data = {
    franchises: [{ id: "f", name: "The Traitors Testland", country: "Testland" }],
    seasons: [{ id: "s", franchise_id: "f", season_number: 1, title: "S1" }],
    people: ["a", "b", "c"].map((id) => ({ id, name: id })),
    locations: [place("l1", "city", "Ghent", "Flanders"), place("l2", "region", "Queensland", null), place("l3", "country", "Testland", null)],
    person_locations: ["a", "b", "c"].map((id, i) => ({ person_id: id, location_id: `l${i + 1}`, is_primary: true, location_type: "based_in" })),
    participations: ["a", "b", "c"].map((id) => ({ id: `p_${id}`, person_id: id, season_id: "s" }))
  };
  const [city, region, country] = getParticipantRows(data);

  assert.deepStrictEqual([city.city, city.region, city.latitude], ["Ghent", "Flanders", 1]);
  assert.deepStrictEqual([region.city, region.region, region.latitude], [null, "Queensland", 1]);
  assert.deepStrictEqual([country.city, country.region, country.latitude, country.country], [null, null, null, "Testland"]);
});
