"""Eventos do Calendário de envios: cada card no dia e hora da exibição (= vencimento)."""

import datetime

import frappe
from frappe.utils import get_datetime

# 1 hora: altura suficiente para nome + horário na visão Semana/Dia.
DURACAO_EVENTO = datetime.timedelta(hours=1)


@frappe.whitelist()
def get_events(start, end, filters=None, **kwargs):
	"""Chamado pela visão Calendário do Frappe (get_events_method).

	Respeita as permissões do usuário e os filtros escolhidos na tela.
	"""
	filtros = frappe.parse_json(filters) if filters else []
	filtros = list(filtros) + [
		["Envio Programacao", "data_hora_exibicao", ">=", get_datetime(start)],
		["Envio Programacao", "data_hora_exibicao", "<", get_datetime(end)],
	]
	envios = frappe.get_list(
		"Envio Programacao",
		filters=filtros,
		fields=[
			"name",
			"programa",
			"cliente",
			"etapa",
			"data_hora_exibicao",
			"ao_vivo",
			"reprise",
			"docstatus",
		],
		order_by="data_hora_exibicao asc",
		limit_page_length=0,
	)
	eventos = []
	for e in envios:
		inicio = get_datetime(e.data_hora_exibicao)
		titulo = e.programa or e.name
		if e.cliente:
			titulo = f"{titulo} — {e.cliente}"
		if e.ao_vivo:
			titulo = f"[AO VIVO] {titulo}"
		eventos.append(
			{
				**e,
				"titulo_evento": titulo,
				"inicio": inicio,
				# o evento nunca passa da meia-noite (senão vira uma faixa de dois dias no mês)
				"fim": min(inicio + DURACAO_EVENTO, datetime.datetime.combine(inicio.date(), datetime.time(23, 59))),
			}
		)
	return eventos
