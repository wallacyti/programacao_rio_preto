// Programação Rio Preto – ajustes de tela carregados em todas as páginas (hooks.py, app_include_js).
//
// 1) Formulário de "novo card" no mesmo jeito do formulário inicial do Pipefy
//    (PROGRAMAÇÃO_RIO PRETO): mesmos campos, mesma ordem, mesmos nomes, com uma
//    explicação curta embaixo de cada um. Abre em qualquer "novo" (botão Adicionar,
//    "+" do Kanban, clique no Calendário).
// 2) Seletor de "Data e hora da exibição": mantém o calendário, mas troca as barrinhas
//    de arrastar a hora por caixas para digitar hora, minutos e segundos.
(() => {
	const DOCTYPE = "Envio Programacao";

	// ------------------------------------------------------------ hora digitada
	// Vale para os campos de data e hora do Envio Programacao e para os campos
	// marcados com prp_hora_manual (o formulário de novo card).
	const Datetime = frappe.ui.form.ControlDatetime;
	if (Datetime && !Datetime.prototype._prp_hora_manual) {
		const original = Datetime.prototype.set_datepicker;
		Datetime.prototype.set_datepicker = function () {
			original.apply(this, arguments);
			if (this.doctype === DOCTYPE || this.df.prp_hora_manual) {
				hora_manual(this);
			}
		};
		Datetime.prototype._prp_hora_manual = true;
	}

	function hora_manual(ctl) {
		const dp = ctl.datepicker;
		const tp = dp && dp.timepicker;
		if (!tp || dp.$datepicker.find(".prp-hora").length) return;

		const com_segundos = (dp.opts.timeFormat || "").includes("s");
		const partes = com_segundos ? ["h", "m", "s"] : ["h", "m"];
		const nomes = { h: "hora", m: "minutos", s: "segundos" };
		const $caixa = $(`<div class="prp-hora">
			${partes
				.map(
					(p) => `<input type="text" inputmode="numeric" maxlength="2" data-parte="${p}"
						placeholder="${p === "h" ? "hh" : p === "m" ? "mm" : "ss"}" title="${nomes[p]}">`
				)
				.join("<span>:</span>")}
			<small title="Digite a hora e aperte Enter">Enter ↵</small>
		</div>`);
		// Escolher o dia não fecha o seletor: dá para digitar a hora logo embaixo.
		// Fecha com Enter nas caixas ou clicando fora.
		dp.opts.autoClose = false;
		const $time = dp.$datepicker.find(".datepicker--time");
		$time.find(".datepicker--time-sliders, .datepicker--time-current").hide();
		$time.append($caixa);
		const $inputs = $caixa.find("input");

		const dois = (n) => String(n).padStart(2, "0");
		const preencher = () => {
			const valores = { h: tp.hours, m: tp.minutes, s: tp.seconds || 0 };
			$inputs.each(function () {
				// não mexe na caixa em que a pessoa está digitando
				if (this !== document.activeElement) this.value = dois(valores[this.dataset.parte]);
			});
		};
		const limites = { h: 23, m: 59, s: 59 };
		const aplicar = () => {
			const v = {};
			for (const p of partes) {
				const $i = $inputs.filter(`[data-parte=${p}]`);
				const n = $i.val().trim() === "" ? 0 : Number($i.val());
				if (!Number.isInteger(n) || n < 0 || n > limites[p]) {
					$i.addClass("prp-invalida");
					return false;
				}
				$i.removeClass("prp-invalida");
				v[p] = n;
			}
			// Dia: o escolhido no calendário, senão o do campo, senão hoje.
			const atual = ctl.get_value();
			const base =
				dp.lastSelectedDate || dp.selectedDates[0] || (atual ? frappe.datetime.str_to_obj(atual) : new Date());
			const quando = new Date(base);
			quando.setHours(v.h, v.m, v.s || 0, 0);
			const novo = moment(quando).format("YYYY-MM-DD HH:mm:ss");
			if (novo === atual) return true;
			// Grava direto no campo; a trava do próprio Frappe (_suppress_change) evita
			// que o seletor e o campo fiquem se atualizando um ao outro sem parar.
			ctl._suppress_change = true;
			Promise.resolve(ctl.set_value(novo)).finally(() => {
				ctl._suppress_change = false;
				preencher();
			});
			return true;
		};

		// Os eventos das caixas não sobem para o campo de data: o Frappe tentaria ler
		// "20" como se fosse a data inteira e entraria em laço com o seletor.
		$inputs.on("change input keydown keyup keypress focus blur focusin focusout", (e) => e.stopPropagation());
		// Clicar nas caixas não devolve o foco para o campo (o seletor faria isso).
		$inputs.on("mouseup", (e) => {
			e.originalEvent.timepickerFocus = true;
		});
		$inputs.on("focus", function () {
			this.select();
		});
		$inputs.on("input", function () {
			this.value = this.value.replace(/\D/g, "").slice(0, 2);
			// dois dígitos: pula para a próxima caixa
			if (this.value.length === 2) {
				const $prox = $(this).nextAll("input").first();
				if ($prox.length) $prox.trigger("focus");
			}
		});
		$inputs.on("change", aplicar);
		$inputs.on("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				if (aplicar()) dp.hide();
			} else if (e.key === "Escape") {
				dp.hide();
			}
		});
		// Saiu das caixas para fora do seletor: aplica e fecha.
		$inputs.on("blur", () => {
			setTimeout(() => {
				const ativo = document.activeElement;
				if (dp.$datepicker[0].contains(ativo) || ativo === ctl.$input[0]) return;
				aplicar();
				dp.hide();
			}, 150);
		});

		// Ao abrir o seletor (ou trocar o dia), as caixas mostram a hora atual do campo.
		const ao_abrir = dp.opts.onShow;
		dp.opts.onShow = function () {
			if (ao_abrir) ao_abrir.apply(this, arguments);
			preencher();
		};
		ctl.$input.on("change", () => setTimeout(preencher, 0));
		preencher();
	}

	// ------------------------------------------------------------ novo card
	const CAMPOS = [
		{
			fieldtype: "HTML",
			fieldname: "prp_intro",
			options: `<div class="text-muted small" style="margin-bottom:6px">
				Preencha para abrir o card. Ele entra em <b>Aguardando Entrega</b>.
				Os campos com <span class="text-danger">*</span> são obrigatórios.</div>`,
		},
		{
			fieldtype: "Link",
			fieldname: "cliente",
			options: "Cliente Programacao",
			label: "CLIENTE",
			get_query: () => ({ filters: { ativo: 1 } }),
			reqd: 1,
			description: "Quem envia o material. Ex.: REDEVIDA SP, PRODUÇÃO INTERNA, DEPTO. COMERCIAL.",
		},
		{
			fieldtype: "Link",
			fieldname: "programa",
			options: "Programa TV",
			label: "PROGRAMA",
			get_query: () => ({ filters: { ativo: 1 } }),
			reqd: 1,
			description: "Digite parte do nome para achar na lista (ex.: \"terço\", \"missa\", \"novena\").",
		},
		{
			fieldtype: "Datetime",
			fieldname: "data_hora_exibicao",
			label: "DATA E HORA DA EXIBIÇÃO",
			reqd: 1,
			hide_timezone: 1,
			prp_hora_manual: 1,
			description:
				"Escolha o dia no calendário e digite a hora embaixo dele. É o vencimento do card no Kanban e no Calendário.",
		},
		{
			// Só de exibição: o sistema grava o filtro sozinho a partir da data.
			fieldtype: "HTML",
			fieldname: "prp_filtro_data",
			options: `<div class="form-group">
				<div class="control-label">FILTRO DATA</div>
				<div class="prp-filtro-valor form-control" style="background:var(--surface-gray-1,#f8f8f8);color:var(--ink-gray-6,#666)">—</div>
				<p class="help-box small text-muted">Preenchido automaticamente com a data da exibição.</p>
			</div>`,
		},
		{
			fieldtype: "Small Text",
			fieldname: "retranca",
			label: "RETRANCA / NOME DO ARQUIVO",
			description: "Nome do arquivo enviado. Se tiver vários blocos, um por linha (BL1, BL2...).",
		},
		{
			fieldtype: "Small Text",
			fieldname: "observacoes",
			label: "OBSERVAÇÕES",
			description: "Qualquer informação útil para quem vai receber ou programar.",
		},
		{
			fieldtype: "HTML",
			fieldname: "prp_tipo_titulo",
			options: `<div class="control-label" style="margin-top:4px">TIPO DE EXIBIÇÃO:</div>`,
		},
		{ fieldtype: "Check", fieldname: "ao_vivo", label: "AO VIVO" },
		{
			fieldtype: "Check",
			fieldname: "reprise",
			label: "REPRISE",
			description: "Marque o que se aplica. Pode deixar os dois em branco.",
		},
	];

	function filtro(valor) {
		return valor ? frappe.datetime.str_to_user(String(valor).slice(0, 10)) : "";
	}

	frappe.provide("frappe.ui.form");
	frappe.ui.form.EnvioProgramacaoQuickEntryForm = class extends frappe.ui.form.QuickEntryForm {
		set_meta_and_mandatory_fields() {
			this.meta = frappe.get_meta(this.doctype);
			this.docfields = CAMPOS.map((df) => ({ ...df }));
			const data = this.docfields.find((df) => df.fieldname === "data_hora_exibicao");
			data.onchange = () => this.mostrar_filtro(this.get_value("data_hora_exibicao"));
		}

		is_quick_entry() {
			return true;
		}

		get_title() {
			return "PROGRAMAÇÃO_RIO PRETO · Novo card";
		}

		render_dialog() {
			super.render_dialog();
			this.$wrapper.addClass("prp-novo-envio");
			this.mostrar_filtro(this.doc.data_hora_exibicao);
		}

		// O padrão troca a definição de cada campo pela do DocType (rótulo "Cliente",
		// esconde campo só-leitura vazio...). Aqui valem os campos definidos acima.
		attach_doc_and_docfields(refresh) {
			for (const campo of this.fields_list) {
				if (refresh && campo.refresh) campo.refresh();
			}
		}

		// Só copia os valores já preenchidos (ex.: data vinda do Calendário).
		set_defaults() {
			for (const df of CAMPOS) {
				const valor = this.doc[df.fieldname];
				if (this.fields_dict[df.fieldname] && df.fieldtype !== "HTML" && !is_null(valor) && valor !== "") {
					this.fields_dict[df.fieldname].set_input(valor);
				}
			}
		}

		mostrar_filtro(valor) {
			this.$wrapper.find(".prp-filtro-valor").text(filtro(valor) || "—");
		}

		process_after_insert(r) {
			super.process_after_insert(r);
			// Kanban e Calendário mostram o card novo na hora.
			const lista = window.cur_list;
			if (lista && lista.doctype === DOCTYPE) {
				if (lista.calendar && lista.calendar.refresh) lista.calendar.refresh();
				else if (lista.refresh) lista.refresh();
			}
		}
	};

	if (!document.getElementById("prp-novo-envio-css")) {
		const style = document.createElement("style");
		style.id = "prp-novo-envio-css";
		style.textContent = `
			.prp-novo-envio .modal-dialog { max-width: 560px; }
			.prp-novo-envio .control-label { font-weight: 600; letter-spacing: .2px; }
			.prp-novo-envio .help-box { margin-top: 3px; }
			.prp-novo-envio textarea.form-control { height: 64px !important; min-height: 64px; }
			.prp-novo-envio .frappe-control[data-fieldname="ao_vivo"],
			.prp-novo-envio .frappe-control[data-fieldname="reprise"] { margin-bottom: 4px; }

			/* hora digitada no seletor (no lugar das barrinhas) */
			.datepicker--time .prp-hora { display: flex; align-items: center; gap: 4px; width: 100%; justify-content: center; padding: 2px 0; }
			.datepicker--time .prp-hora input {
				width: 42px; height: 30px; text-align: center; font-size: 15px; font-variant-numeric: tabular-nums;
				border: 1px solid var(--outline-gray-2, #ddd); border-radius: 6px; background: var(--surface-white, #fff);
				color: var(--ink-gray-8, #333); outline: none;
			}
			.datepicker--time .prp-hora input:focus { border-color: var(--outline-gray-4, #999); }
			.datepicker--time .prp-hora input.prp-invalida { border-color: var(--ink-red-4, #e03636); }
			.datepicker--time .prp-hora span { font-weight: 600; }
			.datepicker--time .prp-hora small { margin-left: 8px; color: var(--ink-gray-5, #888); white-space: nowrap; }
		`;
		document.head.appendChild(style);
	}
})();
