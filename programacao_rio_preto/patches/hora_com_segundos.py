import frappe


def execute():
	"""Volta a hora do site para hora:minutos:segundos.

	Uma versão anterior do app trocava para HH:mm (sem segundos); o pessoal prefere
	ver e digitar os segundos também. Só desfaz o que o app tinha feito.
	"""
	if frappe.db.get_single_value("System Settings", "time_format") == "HH:mm":
		frappe.db.set_single_value("System Settings", "time_format", "HH:mm:ss")
		frappe.db.set_default("time_format", "HH:mm:ss")
		frappe.clear_cache()
