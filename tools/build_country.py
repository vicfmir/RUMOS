"""Junta os estados de data.json no contorno do Brasil (campo `country`), usado pela dica do contorno.

Uso: python3 tools/build_country.py data.json      (precisa de: pip install shapely)

Os outros campos não mudam: a ordem das cidades faz parte do sorteio.
"""
import json, sys
from itertools import accumulate
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import unary_union

from pack import pack_ring

GAP = 0.03         # graus: fecha as frestas entre estados vizinhos
TOLERANCE = 0.015  # graus, cerca de 1,5 km
MIN_AREA = 0.0008  # graus²: tira sobras e ilhotas, mas mantém Fernando de Noronha


def unpack(q):
    return list(zip(accumulate(q[0::2]), accumulate(q[1::2])))


def main(path):
    file = Path(path)
    data = json.loads(file.read_text(encoding='utf-8'))
    parts = [Polygon([(x / 1000, y / 1000) for x, y in unpack(q)]).buffer(0)
             for rings in data['states'].values() for q in rings if len(q) >= 8]
    whole = unary_union([p.buffer(GAP) for p in parts]).buffer(-GAP).simplify(TOLERANCE)
    polys = [p for p in getattr(whole, 'geoms', [whole]) if p.area > MIN_AREA]
    data['country'] = [pack_ring([v for point in p.exterior.coords for v in point]) for p in polys]
    file.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(polys), 'polígonos,', sum(len(r) for r in data['country']) // 2, 'pontos')


if __name__ == '__main__':
    main(sys.argv[1])
