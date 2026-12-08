"""Cards de exemplo copiados dos prints do pipe PROGRAMAÇÃO_RIO PRETO (12/11/2026).

Servem para comparar o Frappe com o Pipefy lado a lado. Ficam marcados com a tag
"EXEMPLO" e o ID "EXEMPLO-n", e saem com um comando:

  bench --site helpdesk.localhost execute programacao_rio_preto.exemplos.criar
  bench --site helpdesk.localhost execute programacao_rio_preto.exemplos.criar_calendario
  bench --site helpdesk.localhost execute programacao_rio_preto.exemplos.remover   # apaga todos

Não use em produção.
"""

import datetime

import frappe

from programacao_rio_preto import fluxo

TAG = "EXEMPLO"

# (etapa, programa, cliente, exibição dd/mm/aaaa hh:mm, extras)
CARDS = [
	(fluxo.AGUARDANDO_ENTREGA, "CONTA COMIGO DALCIDES", "REDEVIDA SP", "11/10/2026 01:00", {}),
	(fluxo.AGUARDANDO_ENTREGA, "FRENTE A FRENTE - BRASÍLIA", "REDEVIDA BRASÍLIA", "04/11/2026 22:00", {}),
	(
		fluxo.AGUARDANDO_ENTREGA,
		"REDEVIDA SERTANEJA COM Pe. ALESSANDRO CAMPOS",
		"REDEVIDA SP",
		"06/11/2026 20:30",
		{},
	),
	(fluxo.AGUARDANDO_ENTREGA, "ESPECIAL", "OUTROS", "07/11/2026 18:00", {}),
	(fluxo.AGUARDANDO_ENTREGA, "KERIGMA", "PRODUÇÃO INTERNA", "10/11/2026 22:30", {}),
	(
		fluxo.PROGRAMAS_RECEBIDOS,
		"ANATOMIA DO PODER",
		"REDEVIDA SP",
		"15/11/2026 20:30",
		{
			"retranca": "ANATOMIA-DO-PODER_0723_151126_DOM_BL1.mxf\nANATOMIA-DO-PODER_0723_151126_DOM_BL2.mxf",
		},
	),
	(
		fluxo.PROGRAMAS_RECEBIDOS,
		"NOVENA MARIA PASSA À FRENTE",
		"REDEVIDA SP",
		"15/11/2026 06:35",
		{"retranca": "MARIA-PASSA-A-FRENTE_2225_281126.mxf"},
	),
	(
		fluxo.PROGRAMAS_RECEBIDOS,
		"NOVENA MARIA PASSA À FRENTE",
		"REDEVIDA SP",
		"17/11/2026 08:00",
		{"retranca": "MARIA-PASSA-A-FRENTE_2549_171126.mxf"},
	),
	(
		fluxo.ENVIADO_PROGRAMACAO,
		"A VOZ DO PASTOR – DOM ORANI",
		"REDEVIDA RJ",
		"31/08/2025 04:00",
		{"_tags": ["PROGRAMADO NO MASTER"], "recebido_com_erro": "Não"},
	),
	(
		fluxo.ENVIADO_PROGRAMACAO,
		"KERIGMA",
		"PRODUÇÃO INTERNA",
		"13/09/2025 10:40",
		{
			"retranca": "OPEC_KERIGMA_DOM-VALDIR-JOSE-CASTRO_PJ_BLU_120925_MASTER",
			"observacoes": "programa pronto na master e no viz",
			"ao_vivo": 1,
			"recebido_com_erro": "Não",
		},
	),
	(
		fluxo.ENVIADO_PROGRAMACAO,
		"KERIGMA",
		"PRODUÇÃO INTERNA",
		"20/09/2025 10:30",
		{"ao_vivo": 1, "_tags": ["PROGRAMADO NO MASTER"], "recebido_com_erro": "Não"},
	),
	(
		fluxo.EXIBIDO,
		"ESCOLHAS DA VIDA - MANHÃ",
		"REDEVIDA SP",
		"12/11/2026 11:00",
		{"ao_vivo": 1, "_tags": ["AO VIVO"], "recebido_master_com_erro": "Não", "erro_exibicao": "Não"},
	),
	(
		fluxo.EXIBIDO,
		"TERÇO DE NOSSA SENHORA 10H",
		"REDEVIDA SP",
		"12/11/2026 09:45",
		{
			"retranca": "TERCO-DE-NOSSA-SENHORA_019.mxf",
			"_tags": ["PROGRAMADO NO MASTER"],
			"recebido_com_erro": "Não",
			"recebido_master_com_erro": "Não",
			"erro_exibicao": "Não",
		},
	),
]


def _garantir(doctype, nome):
	if not frappe.db.exists(doctype, nome):
		frappe.get_doc({"doctype": doctype, "nome": nome, "ativo": 1}).insert(ignore_permissions=True)


def criar():
	"""Cria os cards de exemplo (pula os que já existem)."""
	criados = 0
	for i, (etapa, programa, cliente, exibicao, extras) in enumerate(CARDS, start=1):
		ident = f"EXEMPLO-{i}"
		if frappe.db.exists("Envio Programacao", {"pipefy_id": ident}):
			continue
		_garantir("Programa TV", programa)
		_garantir("Cliente Programacao", cliente)
		quando = datetime.datetime.strptime(exibicao, "%d/%m/%Y %H:%M")
		extras = dict(extras)
		tags = extras.pop("_tags", [])
		doc = frappe.get_doc(
			{
				"doctype": "Envio Programacao",
				"programa": programa,
				"cliente": cliente,
				"data_hora_exibicao": quando,
				"etapa": etapa,
				"pipefy_id": ident,
				"pipefy_criado_por": "exemplo dos prints do Pipefy",
				"pipefy_criado_em": quando - datetime.timedelta(days=3),
				**extras,
			}
		)
		# mesmo caminho do importador: coloca o card direto na etapa do print
		doc.flags.importando_pipefy = True
		doc.insert(ignore_permissions=True)
		for tag in [TAG, *tags]:
			doc.add_tag(tag)
		criados += 1
	frappe.db.commit()
	print(f"{criados} cards de exemplo criados.")
	return criados


# Cards para ver o Calendário: datas relativas a hoje (dias, hora, minuto).
# (dias a partir de hoje, hora, etapa, programa, cliente, extras)
CARDS_CALENDARIO = [
	(-3, "11:00", fluxo.EXIBIDO, "ESCOLHAS DA VIDA - MANHÃ", "REDEVIDA SP", {"ao_vivo": 1, "_tags": ["AO VIVO"]}),
	(-2, "20:30", fluxo.ENVIADO_PROGRAMACAO, "ANATOMIA DO PODER", "REDEVIDA SP", {"_tags": ["PROGRAMADO NO MASTER"]}),
	(-1, "22:00", fluxo.AGUARDANDO_ENTREGA, "FRENTE A FRENTE - BRASÍLIA", "REDEVIDA BRASÍLIA", {}),
	(0, "18:00", fluxo.PROGRAMAS_RECEBIDOS, "NOVENA MARIA PASSA À FRENTE", "REDEVIDA SP", {}),
	(0, "21:00", fluxo.ENVIADO_VIZ_ONE, "REDEVIDA SERTANEJA COM Pe. ALESSANDRO CAMPOS", "REDEVIDA SP", {}),
	(1, "06:35", fluxo.ENVIADO_PROGRAMACAO, "TERÇO DE NOSSA SENHORA 10H", "REDEVIDA SP", {}),
	(2, "10:40", fluxo.PROGRAMAS_RECEBIDOS, "KERIGMA", "PRODUÇÃO INTERNA", {"ao_vivo": 1}),
	(3, "20:00", fluxo.AGUARDANDO_ENTREGA, "CONTA COMIGO DALCIDES", "REDEVIDA SP", {}),
	(4, "08:00", fluxo.REEDICAO, "A VOZ DO PASTOR – DOM ORANI", "REDEVIDA RJ", {}),
	(4, "22:00", fluxo.AGUARDANDO_REENVIO, "MISSA DE APARECIDA", "OUTROS", {}),
	(6, "19:00", fluxo.AGUARDANDO_ENTREGA, "ESPECIAL", "OUTROS", {"reprise": 1}),
	(8, "20:30", fluxo.AGUARDANDO_ENTREGA, "JORNAL DA VIDA", "PRODUÇÃO INTERNA", {"ao_vivo": 1}),
	(10, "07:30", fluxo.AGUARDANDO_ENTREGA, "O SANTO TERÇO – 07:30 PAI ETERNO", "AFIPE – ASSOCIAÇÃO FILHOS DO PAI ETERNO", {}),
	(13, "21:00", fluxo.AGUARDANDO_ENTREGA, "INFOMERCIAL - NUTOP", "DEPTO. COMERCIAL", {}),
	(17, "20:00", fluxo.AGUARDANDO_ENTREGA, "NOVENA DE NATAL", "REDEVIDA SP", {}),
	(18, "23:30", fluxo.AGUARDANDO_ENTREGA, "MISSA DA NOITE DE NATAL DO SENHOR", "PRODUÇÃO INTERNA", {"ao_vivo": 1}),
	(24, "23:00", fluxo.AGUARDANDO_ENTREGA, "MISSA DA VIRADA - RJ", "REDEVIDA RJ", {"ao_vivo": 1}),
]


def criar_calendario():
	"""Cards de teste espalhados de 3 dias atrás até ~3 semanas à frente, para ver o Calendário."""
	hoje = datetime.date.today()
	criados = 0
	for i, (dias, hora, etapa, programa, cliente, extras) in enumerate(CARDS_CALENDARIO, start=1):
		ident = f"EXEMPLO-CAL-{i}"
		if frappe.db.exists("Envio Programacao", {"pipefy_id": ident}):
			continue
		_garantir("Programa TV", programa)
		_garantir("Cliente Programacao", cliente)
		h, m = (int(x) for x in hora.split(":"))
		quando = datetime.datetime.combine(hoje + datetime.timedelta(days=dias), datetime.time(h, m))
		extras = dict(extras)
		tags = extras.pop("_tags", [])
		doc = frappe.get_doc(
			{
				"doctype": "Envio Programacao",
				"programa": programa,
				"cliente": cliente,
				"data_hora_exibicao": quando,
				"etapa": etapa,
				"pipefy_id": ident,
				"pipefy_criado_por": "exemplo para o calendário",
				"pipefy_criado_em": datetime.datetime.combine(hoje - datetime.timedelta(days=5), datetime.time(9, 0)),
				**extras,
			}
		)
		doc.flags.importando_pipefy = True
		doc.insert(ignore_permissions=True)
		for tag in [TAG, *tags]:
			doc.add_tag(tag)
		criados += 1
	frappe.db.commit()
	print(f"{criados} cards de teste criados para o calendário (de {hoje - datetime.timedelta(days=3):%d/%m} a {hoje + datetime.timedelta(days=24):%d/%m}).")
	return criados


def remover():
	"""Apaga todos os cards de exemplo."""
	nomes = frappe.get_all("Envio Programacao", filters={"pipefy_id": ["like", "EXEMPLO-%"]}, pluck="name")
	for nome in nomes:
		frappe.delete_doc("Envio Programacao", nome, ignore_permissions=True, force=True)
	frappe.db.commit()
	print(f"{len(nomes)} cards de exemplo removidos.")
	return len(nomes)
