"""Staticni (sintetichki / ilustrativni) podatoci za MedBridge MK.

VAZNO: brojkite za opstinite se zaokruzeni i ilustrativni, ne se oficijalna statistika.
Pred javna upotreba zameni gi so podatoci od Drzaven zavod za statistika, FZOM i Ministerstvo za zdravstvo.
"""

SPECIALTIES = [
    "Кардиологија", "Радиологија", "Онкологија", "Педијатрија", "Гинекологија",
    "Неврологија", "Ортопедија", "Дерматологија", "Интерна медицина", "Општа медицина",
]

# id, name, lat, lon, population(k, rounded), doctors_per_10k, distance_to_hospital_km, elderly_share(%), missing specialties
_M = [
    ("skopje", "Скопје", 42.00, 21.43, 500, 41, 0, 14, []),
    ("tetovo", "Тетово", 42.01, 20.97, 86, 22, 4, 12, ["Онкологија"]),
    ("kumanovo", "Куманово", 42.13, 21.71, 98, 24, 3, 14, ["Онкологија"]),
    ("bitola", "Битола", 41.03, 21.34, 95, 33, 2, 17, []),
    ("ohrid", "Охрид", 41.12, 20.80, 42, 29, 3, 16, ["Онкологија"]),
    ("prilep", "Прилеп", 41.35, 21.55, 66, 25, 3, 18, ["Онкологија", "Радиологија"]),
    ("strumica", "Струмица", 41.44, 22.64, 54, 26, 4, 17, ["Онкологија", "Неврологија"]),
    ("veles", "Велес", 41.72, 21.77, 43, 23, 3, 18, ["Онкологија", "Радиологија"]),
    ("stip", "Штип", 41.74, 22.19, 47, 27, 3, 17, ["Онкологија"]),
    ("gostivar", "Гостивар", 41.80, 20.91, 60, 18, 5, 11, ["Кардиологија", "Онкологија"]),
    ("kicevo", "Кичево", 41.51, 20.96, 30, 17, 8, 18, ["Кардиологија", "Радиологија", "Онкологија"]),
    ("struga", "Струга", 41.18, 20.68, 63, 17, 10, 14, ["Кардиологија", "Радиологија"]),
    ("kocani", "Кочани", 41.92, 22.41, 28, 19, 6, 20, ["Кардиологија", "Онкологија", "Радиологија"]),
    ("radovis", "Радовиш", 41.64, 22.47, 24, 15, 14, 19, ["Кардиологија", "Радиологија", "Неврологија"]),
    ("mbrod", "Македонски Брод", 41.51, 21.22, 6, 12, 28, 24, ["Кардиологија", "Радиологија", "Педијатрија", "Неврологија"]),
    ("debar", "Дебар", 41.52, 20.53, 17, 11, 32, 15, ["Кардиологија", "Радиологија", "Онкологија", "Неврологија"]),
    ("delcevo", "Делчево", 41.97, 22.77, 17, 10, 38, 22, ["Кардиологија", "Радиологија", "Онкологија", "Педијатрија"]),
    ("berovo", "Берово", 41.71, 22.86, 12, 9, 42, 25, ["Кардиологија", "Радиологија", "Онкологија", "Неврологија", "Педијатрија"]),
    ("krusevo", "Крушево", 41.37, 21.25, 8, 9, 30, 21, ["Кардиологија", "Радиологија", "Онкологија", "Гинекологија"]),
    ("kratovo", "Кратово", 42.08, 22.18, 9, 8, 44, 27, ["Кардиологија", "Радиологија", "Онкологија", "Педијатрија", "Неврологија"]),
]

MUNICIPALITIES = []
for mid, name, lat, lon, pop, dpt, dist, eld, gaps in _M:
    MUNICIPALITIES.append(dict(id=mid, name=name, lat=lat, lon=lon, population_k=pop, doctors_per_10k=dpt,
                               distance_km=dist, elderly_pct=eld, missing=gaps))

# Obrisot na Makedonija (lon, lat) - poednostavuvanje za crtanje na karta
MK_OUTLINE = [(20.46, 41.11), (20.45, 41.51), (20.55, 41.87), (20.60, 42.10), (21.00, 42.20), (21.40, 42.21),
              (21.75, 42.25), (22.35, 42.31), (22.50, 42.15), (22.90, 41.85), (23.03, 41.38), (22.72, 41.17),
              (22.30, 41.15), (21.90, 40.96), (21.10, 40.85), (20.78, 40.92)]

# Tezini na indeksot na zdravstvena nedostapnost (objasneti na stranata "Nauka")
DESERT_WEIGHTS = dict(doctors=0.35, gaps=0.25, distance=0.25, elderly=0.15)
DOCTORS_REF = 45.0      # referentna gustina (lekari / 10.000 zhiteli)
DISTANCE_REF = 45.0     # km
ELDERLY_REF = 28.0      # %


def desert_index(m: dict) -> float:
    s = (DESERT_WEIGHTS["doctors"] * max(0.0, 1 - m["doctors_per_10k"] / DOCTORS_REF)
         + DESERT_WEIGHTS["gaps"] * min(1.0, len(m["missing"]) / 5)
         + DESERT_WEIGHTS["distance"] * min(1.0, m["distance_km"] / DISTANCE_REF)
         + DESERT_WEIGHTS["elderly"] * min(1.0, m["elderly_pct"] / ELDERLY_REF))
    return round(100 * s, 1)


def zone_tier(idx: float) -> dict:
    if idx >= 55:
        return dict(key="red", label="Црвена зона", multiplier=1.0)
    if idx >= 38:
        return dict(key="orange", label="Портокалова зона", multiplier=0.6)
    return dict(key="green", label="Зелена зона", multiplier=0.0)


for _m in MUNICIPALITIES:
    _m["index"] = desert_index(_m)
    _m["tier"] = zone_tier(_m["index"])

MUN_BY_ID = {m["id"]: m for m in MUNICIPALITIES}

