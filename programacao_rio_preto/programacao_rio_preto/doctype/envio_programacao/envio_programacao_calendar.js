// Calendário dos envios: cada card no dia e hora da exibição (= vencimento do card),
// na cor da etapa (as mesmas do Kanban). Carregado pelo Frappe (<doctype>_calendar.js).
(() => {
	const DOCTYPE = "Envio Programacao";

	const COR_ETAPA = {
		"Aguardando Entrega": "red",
		"Aguardando Reenvio": "pink",
		"Programas Recebidos": "amber",
		"Reedição": "orange",
		"Enviado para o VIZ One": "purple",
		"Enviado Programação": "blue",
		"Exibido": "green",
	};

	// Ajustes visuais só deste calendário (classe prp-calendario no .fc).
	const CSS = `
		/* Semana/Dia: nome em cima (1 linha, com reticências) e horário embaixo, sem sobrepor */
		.prp-calendario .fc-timegrid-event .fc-event-main { padding: 3px 6px; overflow: hidden; }
		.prp-calendario .fc-timegrid-event .fc-event-main-frame { flex-direction: column-reverse; justify-content: flex-end; gap: 1px; min-height: 0; }
		.prp-calendario .fc-timegrid-event .fc-event-title-container { flex: none; }
		.prp-calendario .fc-timegrid-event .fc-event-title,
		.prp-calendario .fc-timegrid-event .fc-event-time {
			position: static; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
			font-size: 11.5px; line-height: 1.35;
		}
		.prp-calendario .fc-timegrid-event .fc-event-title {
			font-weight: 600; white-space: normal;
			display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
		}
		/* linhas de horário um pouco mais altas */
		.prp-calendario .fc-timegrid-slot { height: 1.9em; }
		/* eventos passados: apagados, mas ainda legíveis */
		.prp-calendario .fc-event.fc-event-past { opacity: 0.7; }
	`;
	if (!document.getElementById("prp-calendario-css")) {
		const style = document.createElement("style");
		style.id = "prp-calendario-css";
		style.textContent = CSS;
		document.head.appendChild(style);
	}

	frappe.views.calendar[DOCTYPE] = {
		field_map: {
			id: "name",
			start: "inicio",
			end: "fim",
			title: "titulo_evento",
			allDay: 0,
		},
		get_events_method: "programacao_rio_preto.calendario.get_events",
		get_css_class(evento) {
			return COR_ETAPA[evento.etapa] || "gray";
		},
		options: {
			// Horário de exibição no formato brasileiro (22:00), sem o horário de término.
			eventTimeFormat: { hour: "2-digit", minute: "2-digit", hour12: false },
			slotLabelFormat: { hour: "2-digit", minute: "2-digit", hour12: false },
			displayEventEnd: false,
			// Os envios sempre têm horário: a faixa "all-day" só ocupava espaço.
			allDaySlot: false,
			// Abre a Semana/Dia já no começo da grade da manhã.
			scrollTime: "06:00:00",
			eventMinHeight: 38,
			// Dois programas no mesmo horário ficam lado a lado, sem um cobrir o outro.
			slotEventOverlap: false,
			// Passar o mouse mostra o nome completo e o horário.
			eventDidMount(info) {
				const hora = moment(info.event.start).format("DD/MM HH:mm");
				info.el.setAttribute("title", `${info.event.title}\n${hora} · ${info.event.extendedProps.etapa || ""}`);
			},
			viewDidMount(info) {
				const fc = info.el.closest(".fc");
				if (fc) fc.classList.add("prp-calendario");
			},
			// A data de exibição só muda pelo card (evita mudar sem querer arrastando).
			eventAllow: () => false,
			eventDrop(info) {
				info.revert();
				frappe.show_alert({ message: __("Para mudar a data, abra o card."), indicator: "orange" });
			},
			eventResize(info) {
				info.revert();
			},
			// Clicar num horário vazio: novo envio com a data de exibição já preenchida.
			select(info) {
				if (!frappe.model.can_create(DOCTYPE)) return;
				const inicio = info.allDay
					? moment(info.start).hour(20).minute(0)
					: moment(info.start);
				frappe.new_doc(DOCTYPE, {
					data_hora_exibicao: inicio.format("YYYY-MM-DD HH:mm:ss"),
				});
			},
		},
	};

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
