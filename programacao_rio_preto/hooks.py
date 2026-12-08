import os

app_name = "programacao_rio_preto"
app_title = "Programação Rio Preto"
app_publisher = "REDEVIDA"
app_description = "Controle do envio de VTs para programação e exibição (substitui o pipe PROGRAMAÇÃO_RIO PRETO do Pipefy)"
app_email = ""
app_license = "mit"
required_apps = ["frappe"]

add_to_apps_screen = [
	{
		"name": app_name,
		"logo": "/assets/programacao_rio_preto/logo.svg",
		"title": "Programação RP",
		"route": "/app/programacao-rio-preto",
		"has_permission": "programacao_rio_preto.instalacao.tem_acesso",
	}
]

# Formulário de novo card no estilo do Pipefy (vale para Kanban, Calendário e lista).
# O "?v=" muda a cada alteração do arquivo: o navegador baixa a versão nova
# em vez de usar a cópia guardada (o endereço sem versão ficava em cache).
def _js(nome):
	caminho = os.path.join(os.path.dirname(__file__), "public", "js", nome)
	return "/assets/programacao_rio_preto/js/%s?v=%d" % (nome, int(os.path.getmtime(caminho)))


# novo_envio.js: formulário de novo card + hora digitada no seletor de data.
# equipe_ui.js: membros (página Equipe e aba "Membros" nas Configurações do Kanban).
app_include_js = [_js("novo_envio.js"), _js("equipe_ui.js")]

# Cadastro de usuário simplificado (nome de usuário, fuso São Paulo, setor).
doctype_js = {"User": "public/js/usuario.js"}
doc_events = {"User": {"before_validate": "programacao_rio_preto.usuarios.antes_de_validar_usuario"}}

after_install = "programacao_rio_preto.instalacao.after_install"
after_migrate = "programacao_rio_preto.instalacao.after_migrate"
