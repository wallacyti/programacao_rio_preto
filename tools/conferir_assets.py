"""Confere se os arquivos visuais compilados do Frappe existem (rodar na pasta do bench).

O site carrega CSS/JS pelo nome listado em sites/assets/assets.json. Se algum desses
arquivos sumiu (ex.: o "bench watch" limpou a pasta dist e não terminou de compilar),
a tela abre sem estilo (logo gigante). Sai com código 1 se faltar algum arquivo.
"""

import json
import os
import sys

assets = os.path.join("sites", "assets")
try:
	with open(os.path.join(assets, "assets.json")) as f:
		mapa = json.load(f)
except Exception as e:
	print(f"assets.json não encontrado ou inválido: {e}")
	sys.exit(1)

faltando = []
for nome, caminho in mapa.items():
	if not caminho.startswith("/assets/frappe/"):
		continue
	arquivo = os.path.join("sites", caminho.lstrip("/"))
	if not os.path.exists(arquivo):
		faltando.append(f"{nome} -> {caminho}")

if faltando:
	print(f"{len(faltando)} arquivo(s) visual(is) do Frappe faltando:")
	for linha in faltando[:15]:
		print("  " + linha)
	sys.exit(1)
print("Arquivos visuais do Frappe OK.")
