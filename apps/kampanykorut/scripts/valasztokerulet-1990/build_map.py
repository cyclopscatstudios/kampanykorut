import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from shapely.geometry import LineString, Polygon
from shapely.ops import nearest_points, unary_union

HERE = Path(__file__).parent
SHARED = HERE.parent.parent / "public/assets/jsons/shared"

# The inset in the lower right corner of the source image shows Budapest.
INSET_X, INSET_Y = 750, 393


def label_regions(png_file):
    gray = np.array(Image.open(png_file).convert("L"))
    count, labels = cv2.connectedComponents((gray > 128).astype(np.uint8), connectivity=4)
    return labels


def region_mask(labels, seeds):
    mask = np.zeros(labels.shape, np.uint8)
    for x, y in seeds:
        mask[labels == labels[y, x]] = 1
    return cv2.dilate(mask, np.ones((3, 3), np.uint8))


def mask_polygon(mask, to_geo):
    contours, hierarchy = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    shapes = []
    for i, contour in enumerate(contours):
        if hierarchy[0][i][3] != -1 or len(contour) < 3:
            continue
        holes = [
            contours[j]
            for j in range(len(contours))
            if hierarchy[0][j][3] == i and len(contours[j]) >= 3
        ]
        ring = lambda c: [to_geo(x + 0.5, y + 0.5) for x, y in c[:, 0]]
        shapes.append(Polygon(ring(contour), [ring(h) for h in holes]).buffer(0))
    return max(shapes, key=lambda s: s.area)


def without_holes(shape, width):
    for hole in shape.interiors:
        a, b = nearest_points(Polygon(hole).exterior, shape.exterior)
        shape = shape.difference(LineString([a, b]).buffer(width))
    if shape.geom_type == "MultiPolygon":
        shape = max(shape.geoms, key=lambda g: g.area)
    return shape


def affine(pixel_bounds, geo_bounds):
    x0, y0, x1, y1 = pixel_bounds
    lon0, lat0, lon1, lat1 = geo_bounds
    return lambda x, y: (
        lon0 + (x - x0) / (x1 - x0) * (lon1 - lon0),
        lat1 - (y - y0) / (y1 - y0) * (lat1 - lat0),
    )


def pixel_bounds(labels, districts):
    mask = np.zeros(labels.shape, np.uint8)
    for d in districts:
        mask |= region_mask(labels, d["seeds"])
    ys, xs = np.nonzero(mask)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main(png_file):
    labels = label_regions(png_file)
    districts = json.loads((HERE / "districts.json").read_text())
    oevk = json.loads((SHARED / "oevk_2011.json").read_text())
    shape = lambda d: Polygon(
        [tuple(map(float, p.split()))[::-1] for p in d["poligon"].split(",")]
    ).buffer(0)
    country = unary_union([shape(d).buffer(0.003) for d in oevk]).buffer(-0.003)
    capital = unary_union([shape(d).buffer(0.001) for d in oevk if d["maz"] == "01"]).buffer(-0.001)

    in_inset = lambda d: d["seeds"][0][0] > INSET_X and d["seeds"][0][1] > INSET_Y
    budapest = [d for d in districts if in_inset(d)]
    rest = [d for d in districts if not in_inset(d)]
    to_country = affine(pixel_bounds(labels, rest), country.bounds)
    to_capital = affine(pixel_bounds(labels, budapest), capital.bounds)

    out = []
    for group, to_geo, tolerance in ((budapest, to_capital, 0.0006), (rest, to_country, 0.002)):
        for d in group:
            polygon = mask_polygon(region_mask(labels, d["seeds"]), to_geo)
            center = polygon.representative_point()
            polygon = without_holes(polygon, tolerance / 6).simplify(tolerance)
            out.append(
                {
                    "maz": d["maz"],
                    "evk": d["evk"],
                    "centrum": f"{center.y:.6f} {center.x:.6f}",
                    "poligon": ",".join(
                        f"{lat:.5f} {lon:.5f}" for lon, lat in polygon.exterior.coords
                    ),
                }
            )

    out.sort(key=lambda d: (d["maz"], d["evk"]))
    (SHARED / "valasztokerulet_1990.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2) + "\n"
    )
    print(f"wrote {len(out)} districts")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: build_map.py <Választókerületek_1990-2011.png>")
    main(sys.argv[1])
