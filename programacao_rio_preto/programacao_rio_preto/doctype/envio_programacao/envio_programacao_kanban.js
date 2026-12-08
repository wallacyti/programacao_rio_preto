// Kanban do Envio de Programação no estilo do pipe PROGRAMAÇÃO_RIO PRETO do Pipefy.
// Carregado pelo Frappe automaticamente (<doctype>_kanban.js) e aplicado pelo
// ponto de extensão oficial do Kanban v2 (frappe.kanban_v2.extend_settings).
//
// - Card: etiquetas no topo, título, campos preenchidos, tipo de exibição (AO VIVO / REPRISE),
//   selo de vencimento (vermelho quando a exibição já passou) e tempo na etapa.
// - "+": só na primeira coluna (no Pipefy só se cria card em Aguardando Entrega),
//   abrindo o formulário completo.
(() => {
	const DOCTYPE = "Envio Programacao";
	const ETAPA_INICIAL = "Aguardando Entrega";
	const ETAPA_FINAL = "Exibido";

	function tempo(minutos) {
		const m = Math.abs(Math.round(minutos));
		if (m < 60) return m === 1 ? "1 minuto" : `${m} minutos`;
		const h = Math.round(m / 60);
		if (h < 24) return h === 1 ? "1 hora" : `${h} horas`;
		const d = Math.round(h / 24);
		if (d < 45) return d === 1 ? "1 dia" : `${d} dias`;
		const meses = Math.round(d / 30);
		if (meses < 12) return meses === 1 ? "1 mês" : `${meses} meses`;
		const anos = Math.round(d / 365);
		return anos === 1 ? "1 ano" : `${anos} anos`;
	}

	function selo(opts) {
		return frappe.ui.badge(Object.assign({ size: "sm" }, opts))[0];
	}

	function selo_vencimento(card) {
		if (!card.data_hora_exibicao) return null;
		const exibicao = moment(card.data_hora_exibicao);
		const dia = exibicao.format("DD/MM");
		const minutos = exibicao.diff(moment(), "minutes");
		if (card.etapa === ETAPA_FINAL) {
			return selo({ label: `${__("Exibido")} ${dia}`, theme: "green", icon: "check" });
		}
		if (minutos < 0) {
			return selo({
				label: `Venc ${dia} · há ${tempo(minutos)}`,
				theme: "red",
				icon: "calendar",
				title: __("Exibição vencida"),
			});
		}
		return selo({
			label: `Venc ${dia} · em ${tempo(minutos)}`,
			theme: minutos < 24 * 60 ? "orange" : "gray",
			icon: "calendar",
			title: __("Data da exibição"),
		});
	}

	function selo_tempo_na_etapa(card) {
		if (!card.etapa_desde) return null;
		const minutos = moment().diff(moment(card.etapa_desde), "minutes");
		const $s = frappe.ui.badge({
			label: tempo(minutos),
			icon: "clock",
			variant: "ghost",
			size: "sm",
		});
		frappe.ui.tooltip($s, { text: __("Tempo nesta etapa") });
		return $s[0];
	}

	// Etiquetas no topo do card, como no Pipefy (cores das etiquetas de lá).
	const CORES_ETIQUETA = {
		"PROGRAMADO NO MASTER": "green",
		"AO VIVO": "orange",
		EXEMPLO: "gray",
	};

	function linha_etiquetas(card) {
		const tags = String(card._user_tags || "")
			.split(",")
			.map((t) => t.trim())
			.filter(Boolean);
		if (!tags.length) return null;
		const row = document.createElement("div");
		row.className = "flex items-center gap-1 flex-wrap mb-1";
		tags.forEach((t) =>
			row.appendChild(
				selo({ label: t, theme: CORES_ETIQUETA[t.toUpperCase()] || "blue", variant: "solid" })
			)
		);
		return row;
	}

	function linha_tipo_exibicao(card) {
		const tipos = [];
		if (cint(card.ao_vivo)) tipos.push(selo({ label: "AO VIVO", theme: "orange" }));
		if (cint(card.reprise)) tipos.push(selo({ label: "REPRISE", theme: "violet" }));
		if (!tipos.length) return null;
		const row = document.createElement("div");
		row.className = "flex items-center gap-1 flex-wrap mt-0.5";
		tipos.forEach((t) => row.appendChild(t));
		return row;
	}

	function renderCard(card, el, ctx, page) {
		const rows = document.createElement("div");
		rows.className = "flex flex-col gap-1";
		const etiquetas = linha_etiquetas(card);
		if (etiquetas) rows.appendChild(etiquetas);
		rows.appendChild(page.title_row(card));
		for (const fieldname of page.card_field_list) {
			const df = frappe.meta.get_docfield(page.doctype, fieldname);
			// como no Pipefy, campo vazio não aparece no card
			if (!df || card[fieldname] === null || card[fieldname] === undefined || card[fieldname] === "") continue;
			const row = page.field_row(card, df);
			if (row) rows.appendChild(row);
		}
		const tipo = linha_tipo_exibicao(card);
		if (tipo) rows.appendChild(tipo);
		el.appendChild(rows);

		const foot = document.createElement("div");
		foot.className = "flex items-center justify-between gap-2 mt-3";
		const left = document.createElement("div");
		left.className = "inline-flex items-center gap-2 min-w-0 flex-wrap";
		if (page.show_assigned_to) left.appendChild(page.assign_button(card));
		const venc = selo_vencimento(card);
		if (venc) left.appendChild(venc);
		foot.appendChild(left);
		const na_etapa = selo_tempo_na_etapa(card);
		if (na_etapa) foot.appendChild(na_etapa);
		el.appendChild(foot);

		page.bind_context_menu(el, card);
		abrir_resumo_ao_clicar(el, card, page);
	}

	// ------------------------------------------------------------ resumo do card
	// Clique simples no card: abre uma janela com o resumo e as ações (como no Pipefy).
	// Ctrl/Shift/Cmd + clique continua selecionando cards (editar/apagar vários).
	// Botões, links e o título dentro do card continuam com o comportamento deles.
	function abrir_resumo_ao_clicar(el, card, page) {
		el.addEventListener(
			"click",
			(ev) => {
				if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button !== 0) return;
				if (ev.target.closest("button, a, input, [role=link], .avatar, .kn-card-title")) return;
				// algum card já selecionado: o clique continua mexendo na seleção
				if (page.selected_ids && page.selected_ids.length) return;
				ev.stopImmediatePropagation();
				ev.preventDefault();
				mostrar_resumo(card.name, page);
			},
			true
		);
	}

	const esc = (v) => frappe.utils.escape_html(v == null ? "" : String(v));

	// Campos do formulário inicial aparecem sempre ("—" quando vazios); os demais só se preenchidos.
	function linha(rotulo, valor_html, sempre = true) {
		if (valor_html === "" || valor_html == null) {
			if (!sempre) return "";
			valor_html = `<span class="text-muted">—</span>`;
		}
		return `<div class="prp-resumo-linha">
			<div class="prp-resumo-rotulo">${esc(rotulo)}</div>
			<div class="prp-resumo-valor">${valor_html}</div>
		</div>`;
	}

	async function mostrar_resumo(name, page) {
		let doc, opcoes;
		try {
			[doc, opcoes] = await Promise.all([
				frappe.db.get_doc(DOCTYPE, name),
				frappe.xcall("programacao_rio_preto.fluxo.opcoes_de_movimento", { name }),
			]);
		} catch (e) {
			return;
		}
		const cor = { "Aguardando Entrega": "red", "Aguardando Reenvio": "pink", "Programas Recebidos": "yellow",
			"Reedição": "orange", "Enviado para o VIZ One": "purple", "Enviado Programação": "blue", "Exibido": "green" };
		const tipo = [doc.ao_vivo ? "AO VIVO" : "", doc.reprise ? "REPRISE" : ""].filter(Boolean).join(" · ");
		const responsaveis = JSON.parse(doc._assign || "[]").map((u) => frappe.user.full_name(u)).join(", ");
		const link_viz =
			doc.link_viz && /^https?:\/\//i.test(doc.link_viz)
				? `<a href="${esc(doc.link_viz)}" target="_blank" rel="noopener noreferrer">${esc(doc.link_viz)}</a>`
				: esc(doc.link_viz);
		const etiquetas = (doc._user_tags || "").split(",").map((t) => t.trim()).filter(Boolean);

		const corpo = `
			<div class="prp-resumo">
				<div class="mb-3">
					<span class="indicator-pill ${cor[doc.etapa] || "gray"}">${esc(__(doc.etapa))}</span>
					${etiquetas.map((t) => `<span class="prp-resumo-tag">${esc(t)}</span>`).join("")}
				</div>
				${linha("CLIENTE", esc(doc.cliente))}
				${linha("PROGRAMA", esc(doc.programa))}
				${linha("DATA E HORA DA EXIBIÇÃO", esc(frappe.datetime.str_to_user(doc.data_hora_exibicao)))}
				${linha("FILTRO DATA", esc(doc.filtro_data ? frappe.datetime.str_to_user(doc.filtro_data) : ""))}
				${linha("RETRANCA / NOME DO ARQUIVO", doc.retranca ? `<div style="white-space:pre-line">${esc(doc.retranca)}</div>` : "")}
				${linha("OBSERVAÇÕES", doc.observacoes ? `<div style="white-space:pre-line">${esc(doc.observacoes)}</div>` : "")}
				${linha("TIPO DE EXIBIÇÃO", esc(tipo))}
				${linha("LINK DO VIZ", link_viz)}
				${linha("RESPONSÁVEIS", esc(responsaveis), false)}
				${linha("NA ETAPA DESDE", esc(doc.etapa_desde ? frappe.datetime.str_to_user(doc.etapa_desde) : ""), false)}
				<div class="prp-resumo-mover"></div>
			</div>`;

		const d = new frappe.ui.Dialog({
			title: doc.titulo || doc.programa || name,
			fields: [{ fieldtype: "HTML", fieldname: "corpo", options: corpo }],
			primary_action_label: __("Abrir card"),
			primary_action() {
				d.hide();
				frappe.set_route("Form", DOCTYPE, name);
			},
		});

		// Botões "Mover para" (os mesmos destinos do formulário)
		const $mover = d.$wrapper.find(".prp-resumo-mover");
		const pode_editar = frappe.model.can_write(DOCTYPE);
		if (pode_editar && opcoes && opcoes.length) {
			$mover.append(`<div class="prp-resumo-rotulo" style="margin-top:12px">MOVER PARA</div>`);
			const $botoes = $(`<div class="flex flex-wrap gap-2 mt-1"></div>`).appendTo($mover);
			for (const op of opcoes) {
				const rotulo = (op.volta ? "← " : "→ ") + __(op.etapa);
				const $b = $(`<button class="btn btn-default btn-sm">${esc(rotulo)}</button>`).appendTo($botoes);
				$b.on("click", () => mover(op, name, d, page));
			}
		}
		d.$wrapper.addClass("prp-resumo-dialogo");
		d.show();
	}

	function mover(op, name, d, page) {
		if (op.pendencias && op.pendencias.length) {
			frappe.msgprint({
				title: __("Falta preencher antes de mover"),
				indicator: "orange",
				message:
					`<ul>${op.pendencias.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` +
					__("Clique em <b>Abrir card</b> para preencher."),
			});
			return;
		}
		frappe
			.xcall("programacao_rio_preto.fluxo.mover", { name, etapa: op.etapa })
			.then(() => {
				d.hide();
				frappe.show_alert({ message: __("Movido para {0}", [__(op.etapa)]), indicator: "green" });
				if (page && page.board) page.board.refresh();
				else if (page && page.refresh) page.refresh();
			});
	}

	if (!document.getElementById("prp-resumo-css")) {
		const style = document.createElement("style");
		style.id = "prp-resumo-css";
		style.textContent = `
			.prp-resumo-dialogo .modal-dialog { max-width: 560px; }
			.prp-resumo-linha { display: grid; grid-template-columns: 190px 1fr; gap: 8px; padding: 6px 0;
				border-bottom: 1px solid var(--outline-gray-1, #eee); }
			.prp-resumo-rotulo { font-size: 11.5px; font-weight: 600; color: var(--ink-gray-5, #777); letter-spacing: .2px; }
			.prp-resumo-valor { color: var(--ink-gray-8, #222); word-break: break-word; }
			.prp-resumo-tag { display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: 999px;
				font-size: 11px; background: var(--surface-gray-2, #eee); color: var(--ink-gray-7, #444); }
		`;
		document.head.appendChild(style);
	}

	function renderColumnHeader(column, el) {
		const meta = document.createElement("div");
		meta.className = "kn-column-meta flex items-center gap-1.5 min-w-0";

		const dot = document.createElement("span");
		dot.className = `kn-column-dot indicator shrink-0 ${frappe.scrub(column.color || "gray", "-")}`;
		dot.setAttribute("aria-hidden", "true");

		const title = document.createElement("span");
		title.className = "kn-column-title text-sm-medium text-ink-gray-8 truncate min-w-0";
		title.textContent = column.title;

		const count = document.createElement("span");
		count.className = "kn-column-count text-sm text-ink-gray-5 shrink-0";
		count.textContent = String(column.total ?? "");

		meta.append(dot, title, count);
		el.appendChild(meta);

		// Como no Pipefy: card novo só nasce na primeira fase.
		const etapa = column.id ?? column.title;
		if (etapa === ETAPA_INICIAL && frappe.model.can_create(DOCTYPE)) {
			const $add = frappe.ui.button({
				icon: "plus",
				variant: "ghost",
				size: "sm",
				tooltip: __("Novo envio"),
				css_class: "kn-add-card shrink-0",
				onclick: () => frappe.new_doc(DOCTYPE),
			});
			$add.on("mousedown", (e) => e.stopPropagation());
			el.appendChild($add[0]);
		}
	}

	frappe.kanban_v2.extend_settings(DOCTYPE, { renderCard, renderColumnHeader });

	// Barra lateral: no quadro e no calendário, acende o item certo (e não "Envios").
	function marcar_item_da_barra_lateral() {
		const rota = frappe.get_route() || [];
		if (!(rota[0] === "List" && rota[1] === DOCTYPE)) return;
		const atalho = { Kanban: "kanban-rio-preto", Calendar: "calendario-rio-preto" }[rota[2]];
		if (!atalho) return;
		const $item = $(`.item-anchor[href$='/${atalho}']`).parent();
		if (!$item.length) return;
		$(".active-sidebar").removeClass("active-sidebar");
		$item.addClass("active-sidebar");
	}
	if (!frappe._prp_barra_lateral) {
		frappe._prp_barra_lateral = true;
		frappe.router.on("change", () => setTimeout(marcar_item_da_barra_lateral, 150));
	}
	setTimeout(marcar_item_da_barra_lateral, 150);
})();
