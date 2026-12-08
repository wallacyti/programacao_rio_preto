import frappe
from frappe.tests import IntegrationTestCase

from programacao_rio_preto import calendario


class TestCalendario(IntegrationTestCase):
	def setUp(self):
		for doctype, nome in (("Cliente Programacao", "_TESTE CAL"), ("Programa TV", "_TESTE CAL PROG")):
			if not frappe.db.exists(doctype, nome):
				frappe.get_doc({"doctype": doctype, "nome": nome}).insert()

	def _novo(self, quando, **kw):
		return frappe.get_doc(
			{
				"doctype": "Envio Programacao",
				"cliente": "_TESTE CAL",
				"programa": "_TESTE CAL PROG",
				"data_hora_exibicao": quando,
				**kw,
			}
		).insert()

	def test_eventos_no_periodo(self):
		dentro = self._novo("2031-03-10 20:30:00", ao_vivo=1)
		fora = self._novo("2031-04-10 20:30:00")
		eventos = calendario.get_events("2031-03-01", "2031-04-01")
		nomes = [e["name"] for e in eventos]
		self.assertIn(dentro.name, nomes)
		self.assertNotIn(fora.name, nomes)
		ev = next(e for e in eventos if e["name"] == dentro.name)
		self.assertEqual(ev["titulo_evento"], "[AO VIVO] _TESTE CAL PROG — _TESTE CAL")
		self.assertEqual(ev["etapa"], "Aguardando Entrega")
		self.assertGreater(ev["fim"], ev["inicio"])

	def test_filtro_da_tela(self):
		self._novo("2031-05-10 08:00:00")
		filtros = frappe.as_json([["Envio Programacao", "etapa", "=", "Exibido"]])
		self.assertEqual(calendario.get_events("2031-05-01", "2031-06-01", filters=filtros), [])
