"""Gera mun/UF.json (divisas simplificadas) a partir dos geojson de tbrugz/geodata-br.

Uso: python3 tools/build_shapes.py PASTA_COM_GEOJS mun/

A fonte guarda ilhas e continente como anéis do mesmo polígono. Por isso todos os
anéis entram, e não só o primeiro (que muitas vezes é uma ilhota).
"""
import json, math, sys
from pathlib import Path

from pack import pack_ring

UF = {11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO', 21: 'MA', 22: 'PI',
      23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA', 31: 'MG', 32: 'ES',
      33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS', 50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF'}
TOLERANCE = 0.003  # graus, cerca de 300 m


def simplify(pts, eps):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    length = math.hypot(dx, dy)
    far, at = 0, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]
        d = (abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / length if length
             else math.hypot(p[0] - a[0], p[1] - a[1]))
        if d > far:
            far, at = d, i
    if far <= eps:
        return [a, b]
    return simplify(pts[:at + 1], eps)[:-1] + simplify(pts[at:], eps)


def rings_of(geometry):
    polys = geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]
    source = [ring for poly in polys for ring in poly]
    kept = [s for s in (simplify(r, TOLERANCE) for r in source) if len(s) >= 4]
    if not kept:  # município só de ilhotas: guarda a maior sem simplificar
        kept = [max(source, key=len)]
    return [pack_ring([v for point in ring for v in point]) for ring in kept]


def main(src, out):
    for code, uf in UF.items():
        data = json.loads((Path(src) / f'geojs-{code}-mun.json').read_text(encoding='utf-8-sig'))
        shapes = {f['properties']['id']: rings_of(f['geometry']) for f in data['features']}
        assert all(shapes.values()), uf
        (Path(out) / f'{uf}.json').write_text(json.dumps(shapes, separators=(',', ':')))


if __name__ == '__main__':
    main(*sys.argv[1:3])
