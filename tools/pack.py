"""Formato compacto dos dados: coordenadas em inteiros, cada ponto como diferença do anterior."""


def pack_ring(flat, scale=1000):
    """[lon, lat, lon, lat, …] em graus vira [x0, y0, dx, dy, …] em milésimos de grau."""
    q = [round(v * scale) for v in flat]
    return q[:2] + [q[i] - q[i - 2] for i in range(2, len(q))]


def pack_cities(cities, states):
    """cities: [nome, UF, lat, lon, nível, código IBGE, população, metrópole], na ordem do sorteio.

    A ordem importa: o sorteio diário e as partidas salvas usam a posição na lista.
    """
    ufs = sorted({c[1] for c in cities})
    at = {uf: i for i, uf in enumerate(ufs)}
    return {'ufs': ufs,
            'name': [c[0] for c in cities],
            'uf': [at[c[1]] for c in cities],
            'lat': [round(c[2] * 1e4) for c in cities],
            'lng': [round(c[3] * 1e4) for c in cities],
            'tier': [c[4] for c in cities],
            'id': [c[5] for c in cities],
            'pop': [c[6] for c in cities],
            'metro': [c[7] for c in cities],
            'states': states}
