# Programação Rio Preto — implantação no servidor principal

Guia para subir o app `programacao_rio_preto` (versão **0.2.0**, 08/12/2026) no Frappe de
produção (`frappe.redevida.com.br`). Testado em **Frappe 16.52.0**, no mesmo site do
Helpdesk/chamados_ti. Não depende de nenhum outro app além do `frappe`.

> Tempo estimado: 15–20 min, com uma janela curta de reinício do bench.
> Não precisa compilar nada do Frappe (`bench build` só do próprio app).

---

## 1. Antes de começar

```bash
cd /caminho/do/frappe-bench
bench --site frappe.redevida.com.br backup --with-files
bench --version            # conferir Frappe 16.x
```

Guarde o caminho do backup: ele é o plano de volta (seção 7).

## 2. Baixar o app

Primeira vez:

```bash
bench get-app https://github.com/wallacyti/programacao_rio_preto --branch main
```

(O repositório é privado: use um token do GitHub ou SSH, como nos outros apps da casa.)

Se o app já estiver no bench (atualização):

```bash
cd apps/programacao_rio_preto && git pull && cd ../..
bench pip install -e apps/programacao_rio_preto
```

## 3. Instalar no site

Primeira vez:

```bash
bench --site frappe.redevida.com.br install-app programacao_rio_preto
```

Atualização:

```bash
bench --site frappe.redevida.com.br migrate
```

Depois, nos dois casos:

```bash
bench build --app programacao_rio_preto     # publica public/js em sites/assets (obrigatório)
bench --site frappe.redevida.com.br clear-cache
bench restart                                # ou: sudo supervisorctl restart all
```

> O `bench build --app programacao_rio_preto` é necessário em produção: o nginx serve
> `/assets/programacao_rio_preto/js/*.js` (formulário de novo card, membros, cadastro de
> usuário). Sem ele essas telas voltam ao padrão do Frappe.

## 4. O que a instalação cria

- Papéis **Programação RP - Usuário** e **Programação RP - Gestor**.
- DocTypes: **Envio Programacao** (o card), **Cliente Programacao** (26), **Programa TV** (270),
  **Setor**, histórico de etapas (tabela filha).
- Kanban **Programação Rio Preto** (7 fases, cores do Pipefy), Calendário, contadores por
  fase, área de trabalho e menu lateral do módulo, relatório **Ocorrências**.
- Páginas: `kanban-rio-preto`, `calendario-rio-preto` (atalhos) e `equipe-rio-preto` (membros).
- Clientes e programas são recarregados a cada `migrate` (só cria o que falta; para tirar um
  programa da lista, desmarque **Ativo** — não apague).

Nenhum card de exemplo é criado. **Não rode `programacao_rio_preto.exemplos.*` em produção.**

## 5. Atenção: o que muda fora do módulo

| Onde | O que muda | Observação |
|---|---|---|
| Cadastro de **Usuário** (site inteiro) | Some Nome / Nome do meio / Sobrenome; fica só **Nome de usuário** (vira o nome completo). Novo campo **Setor**. | Vale para usuários de todos os apps. Usuários criados por outros apps (ex.: portal do Helpdesk) continuam funcionando. |
| **Fuso horário** do usuário | Passa a ser sempre `America/Sao_Paulo` ao salvar qualquer usuário (menos Administrator/Guest); o campo some da tela. | Se algum usuário precisar de outro fuso, avisar antes. |
| Campos ocultos no Usuário | `prp_convite_chave` (só o hash) e `prp_convite_validade`, usados pelo convite. | Custom Fields. |
| **Formato de data** | Muda para dd/mm/aaaa **só se** o site estiver no padrão de fábrica (aaaa-mm-dd). | Produção provavelmente já está em dd/mm/aaaa: nada muda. |
| **Formato de hora** | Patch `hora_com_segundos`: se estiver `HH:mm`, volta para `HH:mm:ss`. | Roda uma vez. Se a produção usa `HH:mm` de propósito, comentar a linha em `patches.txt` antes do migrate. |
| Todas as telas do desk | Carregam 2 scripts pequenos (`novo_envio.js`, `equipe_ui.js`). | Só agem no Envio Programacao, nas Configurações do Kanban dele e no cadastro de usuário. |

## 6. Depois de instalar

1. **Conferir:** abrir `/desk/programacao-rio-preto` → Kanban, Calendário, **+ Adicionar**
   (deve abrir "PROGRAMAÇÃO_RIO PRETO · Novo card"), clicar num card (abre o resumo).
2. **Gestores:** no cadastro do usuário, dar o papel **Programação RP - Gestor** a quem vai
   gerenciar a equipe.
3. **Equipe:** o Gestor convida o pessoal em **Cadastros › Equipe** (ou Kanban ›
   Configurações › **Membros**). O convite cria o usuário com o papel **Usuário**, setor e
   nome, e gera um link de ativação (3 dias, uso único) que leva à tela de criar senha.
4. **E-mail (opcional):** com uma **Conta de e-mail** de envio padrão configurada (Google
   Workspace), o convite também vai por e-mail. Sem ela, o Gestor copia o link e manda por
   WhatsApp/Chat. Os links usam o endereço que o Gestor estiver usando no navegador.
5. **Importar do Pipefy (opcional):** ver `LEIA-PRIMEIRO.md`, seção 4 — **simular primeiro**.

Permissões:

| | Usuário | Gestor | System Manager |
|---|---|---|---|
| Ver Kanban / Calendário / Ocorrências | ✅ | ✅ | ✅ |
| Criar, editar e mover cards | ✅ | ✅ | ✅ |
| Apagar cards | — | ✅ | ✅ |
| Clientes, Programas, Setores | só lê | ✅ | ✅ |
| Equipe (convidar / desativar) | — | só como Usuário | ✅ (também Gestor) |

## 7. Plano de volta

Se algo der errado, restaurar o backup da seção 1:

```bash
bench --site frappe.redevida.com.br restore <arquivo-do-backup>.sql.gz \
  --with-public-files <...>-files.tar --with-private-files <...>-private-files.tar
bench --site frappe.redevida.com.br clear-cache && bench restart
```

`bench --site ... uninstall-app programacao_rio_preto` também remove o app, mas apaga os
cards e **não** desfaz as mudanças no cadastro de usuário (Custom Fields/Property Setters) —
por isso o backup é o caminho recomendado.

## 8. Testes

```bash
bench --site <site-de-teste> set-config allow_tests true
bench --site <site-de-teste> run-tests --app programacao_rio_preto    # 18 testes
```

Não rode os testes no site de produção.

## 9. Coisas do ambiente local que NÃO vão para produção

`tools/` (instalador e conserto do Docker no Windows, `conferir_assets.py`) e
`exemplos.py` existem só para o desenvolvimento. O problema do "site sem estilo" era do
`bench watch` do Docker local; produção não usa watch.

## 10. Em aberto (decisões da equipe)

- Papel **Usuário** pode criar cards (hoje pode, como no Pipefy) ou só editar/mover?
- "PROGRAMADO NO MASTER": etiqueta manual ou automática?
- Fases sem print (Aguardando Reenvio, Reedição, Enviado para o VIZ One) e automações do
  Pipefy: os caminhos em `fluxo.py` são uma hipótese.
