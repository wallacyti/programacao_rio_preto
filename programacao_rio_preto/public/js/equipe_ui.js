// Membros do Programação Rio Preto (quem foi convidado e está no app).
// Usado pela página "Equipe" e pela aba "Membros" das Configurações do Kanban.
// Servidor: programacao_rio_preto/equipe.py (Gestor convida como Usuário; admin também como Gestor).
// Carregado em todas as telas pelo hooks.py (app_include_js).
(() => {
	const DOCTYPE = "Envio Programacao";
	const M = "programacao_rio_preto.equipe.";
	const PODE_VER = ["Programação RP - Gestor", "System Manager"];
	const esc = (v) => frappe.utils.escape_html(v == null ? "" : String(v));
	const COR = { Ativo: "green", "Convite enviado": "blue", "Convite vencido": "orange", Desativado: "gray" };
	const AJUDA = `Convide quem vai usar o Kanban e o Calendário. A pessoa recebe um link
		(por e-mail, se o site tiver e-mail configurado, ou você copia e manda pelo WhatsApp/Chat),
		cria a própria senha e já entra só no Programação Rio Preto. O link vale 3 dias e funciona uma vez.`;

	frappe.provide("frappe.prp_equipe");

	frappe.prp_equipe.pode_ver = () => PODE_VER.some((r) => frappe.user.has_role(r));

	// Lista de membros dentro de $alvo. Devolve { recarregar }.
	frappe.prp_equipe.montar = function ($alvo, { mostrar_ajuda = true } = {}) {
		const $corpo = $(`<div class="prp-equipe"></div>`).appendTo($alvo.empty());
		let papeis = [];

		function recarregar() {
			$corpo.html(`<div class="text-muted">Carregando...</div>`);
			return frappe.xcall(M + "listar").then((r) => {
				papeis = r.papeis || [];
				frappe.prp_equipe._papeis = papeis;
				desenhar(r.pessoas || []);
			});
		}

		function desenhar(pessoas) {
			const linhas = pessoas
				.map(
					(p) => `<tr data-usuario="${esc(p.usuario)}">
					<td><div><b>${esc(p.nome)}</b></div><div class="text-muted">${esc(p.usuario)}</div></td>
					<td>${esc(p.setor || "—")}</td>
					<td>${esc(p.papel)}</td>
					<td><span class="indicator-pill ${COR[p.situacao] || "gray"}">${esc(p.situacao)}</span></td>
					<td class="text-muted">${
						p.ultimo_acesso
							? `<span title="${esc(frappe.datetime.str_to_user(p.ultimo_acesso))}">${esc(
									frappe.datetime.prettyDate(p.ultimo_acesso)
							  )}</span>`
							: "nunca entrou"
					}</td>
					<td><div class="prp-acoes">${
						p.pode_gerenciar
							? (p.situacao !== "Ativo" && p.situacao !== "Desativado"
									? `<button class="btn btn-default btn-xs" data-acao="link">Novo link de convite</button>`
									: "") +
							  (p.situacao === "Desativado"
									? `<button class="btn btn-default btn-xs" data-acao="ativar">Reativar</button>`
									: `<button class="btn btn-default btn-xs" data-acao="desativar">Desativar</button>`)
							: ""
					}</div></td>
				</tr>`
				)
				.join("");
			$corpo.html(`
				${mostrar_ajuda ? `<div class="prp-ajuda">${AJUDA}</div>` : ""}
				${
					pessoas.length
						? `<table><thead><tr><th>Pessoa</th><th>Setor</th><th>Papel</th><th>Situação</th><th>Último acesso</th><th></th></tr></thead>
						<tbody>${linhas}</tbody></table>`
						: `<div class="text-muted">Ninguém na equipe ainda. Clique em <b>Convidar pessoa</b>.</div>`
				}`);
		}

		$corpo.on("click", "button[data-acao]", function () {
			const usuario = $(this).closest("tr").data("usuario");
			const acao = $(this).data("acao");
			if (acao === "link") {
				frappe.xcall(M + "novo_link", { usuario }).then((r) => frappe.prp_equipe.mostrar_link(usuario, r));
			} else {
				const ativo = acao === "ativar" ? 1 : 0;
				const fazer = () => frappe.xcall(M + "ativar_desativar", { usuario, ativo }).then(recarregar);
				if (ativo) fazer();
				else frappe.confirm(`Desativar <b>${esc(usuario)}</b>? A pessoa não consegue mais entrar.`, fazer);
			}
		});

		recarregar();
		return { recarregar };
	};

	frappe.prp_equipe.convidar = function (depois) {
		const papeis = frappe.prp_equipe._papeis || ["Programação RP - Usuário"];
		const d = new frappe.ui.Dialog({
			title: "Convidar pessoa",
			fields: [
				{ fieldtype: "Data", fieldname: "email", label: "E-mail", options: "Email", reqd: 1,
					description: "E-mail da pessoa (Google Workspace)." },
				{ fieldtype: "Data", fieldname: "nome", label: "Nome de usuário", reqd: 1,
					description: "Como vai aparecer no sistema e nos cards (ex.: Maria Souza)." },
				{ fieldtype: "Link", fieldname: "setor", label: "Setor", options: "Setor",
					get_query: () => ({ filters: { ativo: 1 } }) },
				{
					fieldtype: "Select",
					fieldname: "papel",
					label: "Papel",
					options: papeis.join("\n"),
					default: papeis[0],
					read_only: papeis.length < 2,
					description:
						"Usuário: cria, edita e move cards. Gestor: também cuida de clientes, programas, setores e dos membros.",
				},
			],
			primary_action_label: "Convidar",
			primary_action(v) {
				d.disable_primary_action();
				frappe
					.xcall(M + "convidar", v)
					.then((r) => {
						d.hide();
						if (depois) depois();
						frappe.prp_equipe.mostrar_link(r.usuario, r);
					})
					.finally(() => d.enable_primary_action());
			},
		});
		d.show();
	};

	frappe.prp_equipe.mostrar_link = function (usuario, r) {
		const d = new frappe.ui.Dialog({
			title: "Convite pronto",
			fields: [
				{
					fieldtype: "HTML",
					fieldname: "msg",
					options: `
						<p>${
							r.email_enviado
								? `Enviamos o convite por e-mail para <b>${esc(usuario)}</b>. Se preferir, copie o link abaixo e mande também.`
								: `O site ainda não tem e-mail de envio configurado. <b>Copie o link</b> e mande para <b>${esc(usuario)}</b> pelo WhatsApp ou Chat.`
						}</p>
						<div class="prp-link-convite">${esc(r.link)}</div>
						<p class="text-muted">Vale 3 dias e funciona uma vez. Ao abrir, a pessoa cria a senha e entra.</p>`,
				},
			],
			primary_action_label: "Copiar link",
			primary_action() {
				frappe.utils.copy_to_clipboard(r.link);
			},
		});
		d.show();
	};

	// ------------------------------------------------------------ aba "Membros"
	// Acrescenta a aba nas Configurações do Kanban (frappe.ui.SettingsDialog), só no
	// quadro do Envio Programacao e só para Gestor/admin.
	const Base = frappe.ui.SettingsDialog;
	if (Base && !Base._prp_membros) {
		frappe.ui.SettingsDialog = class extends Base {
			constructor(opts) {
				try {
					if (eh_configuracao_do_quadro(opts) && frappe.prp_equipe.pode_ver()) {
						opts.tabs[0].items.push(aba_membros());
					}
				} catch (e) {
					console.error(e);
				}
				super(opts);
			}
		};
		frappe.ui.SettingsDialog._prp_membros = true;
	}

	function eh_configuracao_do_quadro(opts) {
		const lista = window.cur_list;
		const grupo = opts && opts.tabs && opts.tabs[0];
		return (
			lista &&
			lista.doctype === DOCTYPE &&
			grupo &&
			grupo.group === __("Kanban Settings") &&
			Array.isArray(grupo.items)
		);
	}

	function aba_membros() {
		let lista = null;
		return {
			id: "prp_membros",
			label: "Membros",
			icon: "users",
			title: "Membros",
			description: "Quem foi convidado para o Programação Rio Preto e pode usar este quadro.",
			actions: [
				{
					label: "Convidar pessoa",
					variant: "solid",
					icon: "plus",
					click: () => frappe.prp_equipe.convidar(() => lista && lista.recarregar()),
				},
			],
			render(panel) {
				lista = frappe.prp_equipe.montar(panel.body);
			},
		};
	}

	if (!document.getElementById("prp-equipe-css")) {
		const style = document.createElement("style");
		style.id = "prp-equipe-css";
		style.textContent = `
			.prp-equipe { padding: 12px 4px; }
			.prp-equipe .prp-ajuda { color: var(--ink-gray-6, #666); margin-bottom: 14px; max-width: 760px; }
			.prp-equipe table { width: 100%; border-collapse: collapse; }
			.prp-equipe th { text-align: left; font-size: 12px; font-weight: 600; color: var(--ink-gray-5, #777);
				padding: 8px 10px; border-bottom: 1px solid var(--outline-gray-2, #e2e2e2); }
			.prp-equipe td { padding: 10px; border-bottom: 1px solid var(--outline-gray-1, #eee); vertical-align: middle; }
			.prp-equipe td .text-muted { font-size: 12px; }
			.prp-equipe .indicator-pill { white-space: nowrap; }
			.prp-equipe .prp-acoes { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
			.prp-link-convite { font-family: var(--font-mono, monospace); font-size: 12px; word-break: break-all;
				background: var(--surface-gray-1, #f6f6f6); border-radius: 8px; padding: 10px; margin: 8px 0; }
		`;
		document.head.appendChild(style);
	}
})();
