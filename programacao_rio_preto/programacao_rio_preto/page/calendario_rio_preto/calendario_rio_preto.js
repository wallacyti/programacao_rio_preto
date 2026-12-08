// Atalho da barra lateral para o Calendário, na mesma guia.
// (Itens do tipo "URL" da barra lateral sempre abrem em nova guia no Frappe 16.)
// A página substitui a si mesma no histórico, para o botão Voltar não cair aqui de novo.
function prp_corrigir_endereco_calendario() {
	const atalho = "/calendario-rio-preto";
	if (window.location.pathname.endsWith(atalho)) {
		const novo =
			window.location.pathname.slice(0, -atalho.length) + "/envio-programacao/view/calendar/default";
		history.replaceState(history.state, "", novo);
	}
}

function prp_abrir_calendario() {
	frappe.route_flags.replace_route = true;
	Promise.resolve(frappe.set_route("List", "Envio Programacao", "Calendar", "default")).then(() => {
		setTimeout(prp_corrigir_endereco_calendario, 50);
		setTimeout(prp_corrigir_endereco_calendario, 500);
	});
}

frappe.pages["calendario-rio-preto"].on_page_load = function (wrapper) {
	frappe.ui.make_app_page({ parent: wrapper, title: __("Calendário"), single_column: true });
};

frappe.pages["calendario-rio-preto"].on_page_show = function () {
	setTimeout(() => {
		if (frappe.get_route_str() === "calendario-rio-preto") prp_abrir_calendario();
	}, 0);
};
