// Cadastro de usuário simplificado: só "Nome de usuário" (vira o nome completo),
// fuso sempre São Paulo e campo Setor. O servidor faz o mesmo ao salvar (usuarios.py).
frappe.ui.form.on("User", {
	refresh(frm) {
		frm.toggle_reqd("username", true);
		// O Frappe preenche o fuso padrão do sistema; aqui é sempre São Paulo.
		if (frm.is_new() && frm.doc.time_zone !== "America/Sao_Paulo") {
			frm.set_value("time_zone", "America/Sao_Paulo");
		}
	},
	username(frm) {
		const nome = (frm.doc.username || "").replace(/\s+/g, " ").trim();
		if (nome) frm.set_value("first_name", nome);
	},
	// O Frappe sugere o nome de usuário a partir do e-mail; ao digitar o e-mail
	// num usuário novo, não deixa o campo de nome vazio.
	email(frm) {
		if (frm.is_new() && !frm.doc.first_name && frm.doc.email) {
			frm.set_value("first_name", frm.doc.email.split("@")[0]);
		}
	},
});
