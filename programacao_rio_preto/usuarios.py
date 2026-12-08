"""Cadastro de usuário simplificado (pedido de 08/12/2026).

- Fuso horário sempre São Paulo (o campo some da tela).
- Só o campo "Nome de usuário": Nome, Nome do meio e Sobrenome somem e o nome
  completo passa a ser o próprio nome de usuário (ex.: "Wallacy Souza").
- Campo novo "Setor" logo abaixo do nome de usuário (lista em Cadastros > Setores).

Vale para o cadastro de usuário do site inteiro.
"""

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
from frappe.custom.doctype.property_setter.property_setter import make_property_setter

FUSO = "America/Sao_Paulo"
USUARIOS_PADRAO = ("Administrator", "Guest")


def garantir_cadastro_usuario():
	create_custom_fields(
		{
			"User": [
				{
					"fieldname": "setor",
					"label": "Setor",
					"fieldtype": "Link",
					"options": "Setor",
					"insert_after": "username",
					"description": "Setor da pessoa (a lista fica em Programação Rio Preto > Cadastros > Setores).",
				},
				# Convite do Programação Rio Preto (equipe.py): chave do link (guardada
				# só como hash) e validade. Escondidos.
				{
					"fieldname": "prp_convite_chave",
					"label": "Chave do convite (Programação RP)",
					"fieldtype": "Data",
					"insert_after": "setor",
					"hidden": 1,
					"read_only": 1,
					"no_copy": 1,
				},
				{
					"fieldname": "prp_convite_validade",
					"label": "Validade do convite (Programação RP)",
					"fieldtype": "Datetime",
					"insert_after": "prp_convite_chave",
					"hidden": 1,
					"read_only": 1,
					"no_copy": 1,
				},
			]
		},
		update=True,
	)
	propriedades = [
		("first_name", "reqd", "0", "Check"),
		("first_name", "hidden", "1", "Check"),
		("middle_name", "hidden", "1", "Check"),
		("last_name", "hidden", "1", "Check"),
		("time_zone", "hidden", "1", "Check"),
		("time_zone", "default", FUSO, "Text"),
		("username", "description", "Nome que aparece no sistema e nos cards (ex.: Wallacy Souza).", "Text"),
	]
	# "Nome de usuário" obrigatório só na tela (usuario.js): outros apps (ex.: helpdesk)
	# criam usuários sem ele.
	if frappe.db.exists("Property Setter", {"doc_type": "User", "field_name": "username", "property": "reqd"}):
		frappe.db.delete("Property Setter", {"doc_type": "User", "field_name": "username", "property": "reqd"})
	for campo, prop, valor, tipo in propriedades:
		make_property_setter("User", campo, prop, valor, tipo, validate_fields_for_doctype=False)
	frappe.clear_cache(doctype="User")


def antes_de_validar_usuario(doc, method=None):
	"""doc_events User.before_validate."""
	if doc.name in USUARIOS_PADRAO:
		return
	# Sempre São Paulo (o Frappe preenche sozinho o fuso padrão do sistema).
	doc.time_zone = FUSO
	nome = " ".join((doc.username or "").split())
	if nome and (doc.is_new() or doc.has_value_changed("username") or not doc.first_name):
		doc.first_name = nome
		doc.middle_name = None
		doc.last_name = None
	# Sem nome de usuário (ex.: criado por outro app): usa o começo do e-mail.
	if not doc.first_name:
		doc.first_name = (doc.email or doc.name or "").split("@")[0]
