import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { DistrictPoligon } from "@shared/types";
import { describe, expect, it } from "vitest";

const sharedDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../apps/kampanykorut/public/assets/jsons/shared",
);

const read = (name: string): DistrictPoligon[] =>
  JSON.parse(readFileSync(join(sharedDir, `${name}.json`), "utf8"));

const points = (poligon: string) =>
  poligon.split(",").map((p) => p.trim().split(/\s+/).map(Number));

describe("budapest_districts.json", () => {
  const districts = read("budapest_districts");

  it("has the 23 districts of Budapest keyed as megyekod 1, oevk 1-23", () => {
    expect(districts.map((d) => [d.maz, d.evk])).toEqual(
      Array.from({ length: 23 }, (_, i) => [
        "01",
        String(i + 1).padStart(2, "0"),
      ]),
    );
  });

  it("has closed polygons of valid coordinates inside Budapest", () => {
    for (const district of districts) {
      const ring = points(district.poligon);
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      for (const [lat, lon] of ring) {
        expect(lat).toBeGreaterThan(47.3);
        expect(lat).toBeLessThan(47.7);
        expect(lon).toBeGreaterThan(18.9);
        expect(lon).toBeLessThan(19.4);
      }
      const [lat, lon] = district.centrum.split(" ").map(Number);
      expect(Number.isFinite(lat) && Number.isFinite(lon)).toBe(true);
    }
  });
});

describe("valasztokerulet_1945.json", () => {
  const districts = read("valasztokerulet_1945");

  it("has the 16 districts keyed as megyekod 1-16, oevk 1", () => {
    expect(districts.map((d) => [d.maz, d.evk])).toEqual(
      Array.from({ length: 16 }, (_, i) => [
        String(i + 1).padStart(2, "0"),
        "01",
      ]),
    );
  });

  it("has closed polygons of valid coordinates inside Hungary", () => {
    for (const district of districts) {
      const ring = points(district.poligon);
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      for (const [lat, lon] of ring) {
        expect(lat).toBeGreaterThan(45.7);
        expect(lat).toBeLessThan(48.6);
        expect(lon).toBeGreaterThan(16.1);
        expect(lon).toBeLessThan(22.9);
      }
    }
  });
});

describe("valasztokerulet_1848.json", () => {
  const districts = read("valasztokerulet_1848");

  it("has the 24 districts keyed as megyekod 1-24, oevk 1", () => {
    expect(districts.map((d) => [d.maz, d.evk])).toEqual(
      Array.from({ length: 24 }, (_, i) => [
        String(i + 1).padStart(2, "0"),
        "01",
      ]),
    );
  });

  it("has closed polygons inside the Kingdom of Hungary and Transylvania", () => {
    for (const district of districts) {
      const ring = points(district.poligon);
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      for (const [lat, lon] of ring) {
        expect(lat).toBeGreaterThan(44.3);
        expect(lat).toBeLessThan(49.8);
        expect(lon).toBeGreaterThan(15.8);
        expect(lon).toBeLessThan(26.6);
      }
    }
  });
});

describe("valasztokerulet_1990.json", () => {
  const districts = read("valasztokerulet_1990");
  const perCounty = [
    32, 7, 10, 7, 13, 7, 7, 7, 9, 6, 8, 5, 4, 16, 6, 10, 5, 5, 7, 5,
  ];

  it("has the 176 districts of 1990, numbered per county", () => {
    expect(districts.map((d) => [d.maz, d.evk])).toEqual(
      perCounty.flatMap((count, county) =>
        Array.from({ length: count }, (_, i) => [
          String(county + 1).padStart(2, "0"),
          String(i + 1).padStart(2, "0"),
        ]),
      ),
    );
  });

  it("has closed polygons of valid coordinates inside Hungary", () => {
    for (const district of districts) {
      const ring = points(district.poligon);
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      for (const [lat, lon] of ring) {
        expect(lat).toBeGreaterThan(45.7);
        expect(lat).toBeLessThan(48.6);
        expect(lon).toBeGreaterThan(16.1);
        expect(lon).toBeLessThan(22.9);
      }
    }
  });
});
