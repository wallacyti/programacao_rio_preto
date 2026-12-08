// Página "Equipe": membros do Programação Rio Preto (a mesma lista aparece na aba
// "Membros" das Configurações do Kanban). A tela fica em public/js/equipe_ui.js.
frappe.pages["equipe-rio-preto"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: "Equipe", single_column: true });
	const $alvo = $("<div></div>").appendTo(page.main);
	const lista = frappe.prp_equipe.montar($alvo);
	page.set_primary_action("Convidar pessoa", () => frappe.prp_equipe.convidar(lista.recarregar), "add");
	page.add_inner_button("Setores", () => frappe.set_route("List", "Setor"));
	$(wrapper).on("show", () => lista.recarregar());
};
