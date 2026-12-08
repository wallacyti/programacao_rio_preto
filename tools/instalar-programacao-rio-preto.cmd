@echo off
rem Instala/atualiza o app Programacao Rio Preto no Docker local.
rem Copie este arquivo para a pasta frappe-dev (ao lado do compose.yaml) e de duplo clique.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0apps\programacao_rio_preto\tools\instalar-dev.ps1"
pause
