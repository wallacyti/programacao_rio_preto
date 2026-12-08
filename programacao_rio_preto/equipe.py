"""Equipe do Programação Rio Preto: convidar pessoas e acompanhar quem já entrou.

Usado pela página "Equipe" (page/equipe_rio_preto).

- Quem pode: Gestor (convida só como Usuário) e System Manager (Usuário ou Gestor).
- O convite cria o usuário já com nome, setor e papel, e gera um link de ativação
  próprio, que vale 3 dias e só uma vez. Ao clicar, a pessoa cai na tela do Frappe
  para criar a senha. O link pode ser enviado por WhatsApp/Chat; se o site tiver
  conta de e-mail de envio configurada, também vai por e-mail.
- Gestor só mexe em pessoas que têm apenas os papéis deste app (não consegue
  gerar link de acesso para um administrador, por exemplo).
"""

from urllib.parse import urlsplit

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit
from frappe.utils import add_days, get_url, now_datetime, validate_email_address
from frappe.utils.data import sha256_hash

from programacao_rio_preto.instalacao import PAPEL_GESTOR, PAPEL_USUARIO, PAPEIS

ADMIN = "System Manager"
VALIDADE_DIAS = 3
# Papéis que vêm com qualquer usuário de sistema e não dão poder extra.
PAPEIS_NEUTROS = {"All", "Guest", "Desk User"}


# ------------------------------------------------------------------ permissões
def _so_gestor_ou_admin():
	frappe.only_for([PAPEL_GESTOR, ADMIN])


def _sou_admin():
	return ADMIN in frappe.get_roles()


def _papeis_que_posso_dar():
	return list(PAPEIS) if _sou_admin() else [PAPEL_USUARIO]


def _pode_gerenciar(usuario):
	"""Gestor só gerencia quem tem apenas papéis deste app."""
	if usuario in ("Administrator", "Guest", frappe.session.user):
		return False
	if _sou_admin():
		return True
	papeis = set(frappe.get_roles(usuario))
	return bool(papeis & set(PAPEIS)) and papeis <= set(PAPEIS) | PAPEIS_NEUTROS


def _exigir_gerenciar(usuario):
	if not _pode_gerenciar(usuario):
		frappe.throw(_("Você não pode alterar esse usuário."), frappe.PermissionError)


# ------------------------------------------------------------------ leitura
@frappe.whitelist()
def listar():
	_so_gestor_ou_admin()
	linhas = frappe.get_all(
		"Has Role",
		filters={"role": ["in", list(PAPEIS)], "parenttype": "User"},
		fields=["parent", "role"],
	)
	papeis_por_usuario = {}
	for linha in linhas:
		papeis_por_usuario.setdefault(linha.parent, set()).add(linha.role)
	if not papeis_por_usuario:
		return {"pessoas": [], "papeis": _papeis_que_posso_dar()}

	usuarios = frappe.get_all(
		"User",
		filters={"name": ["in", list(papeis_por_usuario)], "user_type": "System User"},
		fields=["name", "full_name", "username", "setor", "enabled", "last_login", "prp_convite_validade"],
		order_by="full_name asc",
	)
	agora = now_datetime()
	pessoas = []
	for u in usuarios:
		papeis = papeis_por_usuario.get(u.name, set())
		if not u.enabled:
			situacao = "Desativado"
		elif u.last_login:
			situacao = "Ativo"
		elif u.prp_convite_validade and u.prp_convite_validade > agora:
			situacao = "Convite enviado"
		else:
			situacao = "Convite vencido"
		pessoas.append(
			{
				"usuario": u.name,
				"nome": u.full_name or u.username or u.name,
				"setor": u.setor,
				"papel": "Gestor" if PAPEL_GESTOR in papeis else "Usuário",
				"situacao": situacao,
				"ultimo_acesso": u.last_login,
				"pode_gerenciar": _pode_gerenciar(u.name),
			}
		)
	return {"pessoas": pessoas, "papeis": _papeis_que_posso_dar()}


# ------------------------------------------------------------------ convite
@frappe.whitelist(methods=["POST"])
def convidar(email, nome, setor=None, papel=PAPEL_USUARIO):
	_so_gestor_ou_admin()
	email = (email or "").strip().lower()
	nome = " ".join((nome or "").split())
	if not validate_email_address(email):
		frappe.throw(_("E-mail inválido: {0}").format(email))
	if not nome:
		frappe.throw(_("Informe o nome da pessoa."))
	if papel not in _papeis_que_posso_dar():
		frappe.throw(_("Você não pode convidar com o papel {0}.").format(papel), frappe.PermissionError)
	if setor and not frappe.db.exists("Setor", setor):
		frappe.throw(_("Setor não encontrado: {0}").format(setor))

	if frappe.db.exists("User", email):
		usuario = frappe.get_doc("User", email)
		if usuario.user_type != "System User":
			frappe.throw(_("{0} já existe como usuário do portal; fale com o administrador.").format(email))
		# Pessoa que já existe (ex.: usa outro app): só ganha o papel e o setor.
		if not _sou_admin() and set(frappe.get_roles(email)) - (set(PAPEIS) | PAPEIS_NEUTROS):
			frappe.throw(_("{0} já tem acesso a outras áreas; peça ao administrador.").format(email))
		usuario.flags.ignore_permissions = True
		if setor:
			usuario.setor = setor
		usuario.enabled = 1
		usuario.append_roles(papel)
		usuario.save(ignore_permissions=True)
		ja_existia = True
	else:
		usuario = frappe.get_doc(
			{
				"doctype": "User",
				"email": email,
				"username": nome,
				"first_name": nome,
				"setor": setor,
				"user_type": "System User",
				"send_welcome_email": 0,
				"roles": [{"role": papel}],
			}
		)
		usuario.insert(ignore_permissions=True)
		ja_existia = False

	link = _novo_link(usuario.name)
	enviado = _enviar_email(usuario.name, nome, link)
	return {"usuario": usuario.name, "link": link, "email_enviado": enviado, "ja_existia": ja_existia}


@frappe.whitelist(methods=["POST"])
def novo_link(usuario):
	"""Gera outro link de ativação (o anterior deixa de valer)."""
	_so_gestor_ou_admin()
	_exigir_gerenciar(usuario)
	link = _novo_link(usuario)
	nome = frappe.db.get_value("User", usuario, "full_name") or usuario
	return {"link": link, "email_enviado": _enviar_email(usuario, nome, link)}


@frappe.whitelist(methods=["POST"])
def ativar_desativar(usuario, ativo):
	_so_gestor_ou_admin()
	_exigir_gerenciar(usuario)
	doc = frappe.get_doc("User", usuario)
	doc.enabled = 1 if frappe.utils.cint(ativo) else 0
	doc.save(ignore_permissions=True)
	return doc.enabled


def _novo_link(usuario):
	chave = frappe.generate_hash(length=32)
	frappe.db.set_value(
		"User",
		usuario,
		{
			"prp_convite_chave": sha256_hash(chave),
			"prp_convite_validade": add_days(now_datetime(), VALIDADE_DIAS),
		},
		update_modified=False,
	)
	return get_url(f"/api/method/programacao_rio_preto.equipe.aceitar?chave={chave}")


def _enviar_email(usuario, nome, link):
	"""Manda o convite por e-mail se o site tiver conta de envio. Sem ela, só o link."""
	if not frappe.db.exists("Email Account", {"enable_outgoing": 1, "default_outgoing": 1}):
		return False
	try:
		frappe.sendmail(
			recipients=[usuario],
			subject=_("Convite para o Programação Rio Preto"),
			message=(
				f"<p>Olá, {frappe.utils.escape_html(nome)}!</p>"
				f"<p>{frappe.utils.escape_html(frappe.utils.get_fullname(frappe.session.user))} "
				"convidou você para usar o <b>Programação Rio Preto</b>.</p>"
				f'<p><a href="{link}">Clique aqui para criar sua senha e entrar</a>.</p>'
				f"<p>O link vale {VALIDADE_DIAS} dias e só pode ser usado uma vez.</p>"
			),
			now=True,
		)
		return True
	except Exception:
		frappe.log_error(title="Programação RP: convite por e-mail não enviado")
		return False


# ------------------------------------------------------------------ aceite
@frappe.whitelist(allow_guest=True, methods=["GET"])
@rate_limit(limit=10, seconds=60 * 10)
def aceitar(chave=None):
	"""Link do convite: confere a chave e leva para a tela de criar senha do Frappe."""
	usuario = None
	if chave:
		usuario = frappe.db.get_value(
			"User",
			{
				"prp_convite_chave": sha256_hash(chave),
				"prp_convite_validade": [">", now_datetime()],
				"enabled": 1,
			},
		)
	if not usuario:
		frappe.respond_as_web_page(
			_("Convite inválido ou vencido"),
			_("Este link de convite já foi usado ou passou da validade. Peça um novo ao seu gestor."),
			http_status_code=404,
			indicator_color="red",
		)
		return
	frappe.db.set_value(
		"User", usuario, {"prp_convite_chave": None, "prp_convite_validade": None}, update_modified=False
	)
	doc = frappe.get_doc("User", usuario)
	link = urlsplit(doc._reset_password(send_email=False))
	frappe.db.commit()
	# Caminho relativo: a pessoa continua no mesmo endereço em que abriu o convite
	# (o Frappe monta o link completo com o nome do site, que pode não ser o mesmo).
	frappe.local.response["type"] = "redirect"
	frappe.local.response["location"] = f"{link.path}?{link.query}"
