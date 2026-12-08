import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, now_datetime, time_diff_in_seconds

from programacao_rio_preto import fluxo


class EnvioProgramacao(Document):
	def validate(self):
		self.titulo = self.programa
		self.filtro_data = getdate(self.data_hora_exibicao) if self.data_hora_exibicao else None
		self._validar_link_viz()
		self._controlar_etapa()

	def _validar_link_viz(self):
		"""Só aceita http/https: o botão "Abrir no VIZ" abre o link direto no navegador."""
		if not self.link_viz:
			return
		self.link_viz = self.link_viz.strip()
		if not self.link_viz.lower().startswith(("http://", "https://")):
			frappe.throw(
				_("O link do VIZ deve começar com http:// ou https://"),
				title=_("Link do VIZ inválido"),
			)

	# ------------------------------------------------------------------ etapas
	def _controlar_etapa(self):
		importando = self.flags.importando_pipefy

		if self.is_new():
			if not importando:
				# Todo card nasce na primeira fase, como no Pipefy.
				self.etapa = fluxo.ETAPA_INICIAL
			if not self.historico:
				self._registrar_entrada(self.etapa, self.pipefy_criado_em if importando else None)
			return

		anterior = self.get_doc_before_save()
		origem = anterior.etapa if anterior else None
		if not origem or origem == self.etapa:
			return

		if not importando:
			faltando = fluxo.pendencias(self, origem, self.etapa)
			if faltando:
				frappe.throw(
					"<br>".join(["• " + f for f in faltando]),
					title=_("Não foi possível mover para {0}").format(self.etapa),
				)

		self._registrar_saida(origem)
		self._registrar_entrada(self.etapa)

		# Material reenviado pelo cliente: nova conferência. As respostas anteriores
		# ficam guardadas no "Registro da etapa" do histórico.
		if origem == fluxo.AGUARDANDO_REENVIO and self.etapa == fluxo.PROGRAMAS_RECEBIDOS:
			self._limpar_conferencia_recebimento()

	def _limpar_conferencia_recebimento(self):
		self.recebido_com_erro = None
		self.acao_tomada = None
		self.obs_recebimento = None
		for campo in fluxo.PROBLEMAS:
			self.set(campo, 0)

	def _registrar_entrada(self, etapa, quando=None):
		quando = quando or now_datetime()
		self.etapa_desde = quando
		self.append(
			"historico",
			{"etapa": etapa, "entrada": quando, "usuario": frappe.session.user},
		)

	def _registrar_saida(self, etapa):
		agora = now_datetime()
		aberta = next((h for h in reversed(self.historico) if not h.saida), None)
		if not aberta:
			return
		aberta.saida = agora
		aberta.duracao = max(int(time_diff_in_seconds(agora, aberta.entrada)), 0) if aberta.entrada else 0
		aberta.resumo = fluxo.resumo_da_etapa(self, etapa)
