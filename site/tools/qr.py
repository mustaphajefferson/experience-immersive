"""Régénère le QR code de la fin de la vitrine (vitrine/histoire.js) si l'adresse du site change.
Usage : python3 site/tools/qr.py https://exemple.org/   (nécessite : pip install qrcode)
Correction d'erreur H : le centre (9 × 9 modules) est vidé pour le carré rouge de SCRAP."""
import re, sys, pathlib, qrcode

url = sys.argv[1] if len(sys.argv) > 1 else "https://mustaphajefferson.github.io/experience-immersive/"
q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, border=0)
q.add_data(url); q.make(fit=True)
m = [[1 if v else 0 for v in r] for r in q.get_matrix()]
c = len(m) // 2
for y in range(c - 4, c + 5):
    for x in range(c - 4, c + 5):
        m[y][x] = 0
lignes = ",".join('"' + "".join(map(str, r)) + '"' for r in m)
f = pathlib.Path(__file__).resolve().parent.parent / "vitrine" / "histoire.js"
s = f.read_text()
s, n = re.subn(r"const QR = \[[^\]]*\];", f"const QR = [{lignes}];", s)
assert n == 1, "const QR introuvable dans histoire.js"
f.write_text(s)
print(f"QR {len(m)} × {len(m)} écrit dans {f} pour {url}")
