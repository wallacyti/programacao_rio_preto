@echo off
rem Conserta o site do Frappe que abriu sem estilo (logo gigante, tudo em texto).
rem 1) desliga o "bench watch" e reinicia; 2) recompila o visual do Frappe; 3) religa o app.
rem Fica na pasta frappe-dev (ao lado do compose.yaml): de duplo clique.
cd /d "%~dp0"
echo == Desligando o bench watch e reiniciando o Frappe
docker compose exec -T -w /home/frappe/benches/frappe-bench frappe bash -lc "sed -i 's/^watch:/# watch:/' Procfile; grep -n watch Procfile"
docker compose restart frappe
timeout /t 25 /nobreak >nul
echo == Recompilando o visual do Frappe (1 a 3 minutos)
docker compose exec -T -w /home/frappe/benches/frappe-bench frappe bash -lc "bench build --app frappe && ln -sfn /workspace/apps/programacao_rio_preto/programacao_rio_preto/public sites/assets/programacao_rio_preto && bench --site helpdesk.localhost clear-cache && python3 /workspace/apps/programacao_rio_preto/tools/conferir_assets.py"
echo.
echo Pronto. Abra o Frappe e aperte Ctrl+F5.
pause
