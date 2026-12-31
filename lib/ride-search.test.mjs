import assert from "node:assert/strict";
import test from "node:test";
import { parseMaxPrice, readRideSearch, rideSearchHref } from "./ride-search.ts";

test("a blank budget allows any fare; zero means free rides only", () => {
  assert.equal(parseMaxPrice(" "), undefined);
  assert.equal(rideSearchHref(readRideSearch({})), "/rides");
  const free = readRideSearch({ maxPrice: "0" });
  assert.equal(free.maxPriceCents, 0);
  assert.equal(rideSearchHref(free), "/rides?maxPrice=0.00");
});

test("decimal fares convert to exact cents", () => {
  assert.equal(parseMaxPrice("10.29"), 1029);
  assert.equal(parseMaxPrice(" 9.5 "), 950);
  assert.equal(parseMaxPrice(".05"), 5);
  assert.equal(parseMaxPrice("21474836.47"), 2147483647);
});

test("invalid budgets are not rounded or partially parsed", () => {
  for (const value of ["-1", "1.001", "5abc", "1e2", "Infinity", "21474836.48"]) {
    assert.equal(parseMaxPrice(value), undefined, value);
  }
});

test("a shared link preserves the route, date, price limit and sort", () => {
  const filters = {
    destination: "Main & College, Clemson",
    date: "2028-02-29",
    maxPriceCents: 1295,
    lowestPriceFirst: true,
  };
  const url = new URL(rideSearchHref(filters), "https://example.org");
  assert.equal(url.searchParams.get("maxPrice"), "12.95");
  assert.equal(url.searchParams.get("sort"), "price");
  assert.deepEqual(readRideSearch(Object.fromEntries(url.searchParams)), filters);
});

test("bad links ignore impossible dates and unknown sort modes", () => {
  const filters = readRideSearch({
    maxPrice: ["10", "20"], date: "2027-02-29", sort: "invalid",
  });
  assert.equal(filters.date, undefined);
  assert.equal(filters.maxPriceCents, 1000);
  assert.equal(filters.lowestPriceFirst, false);
});
