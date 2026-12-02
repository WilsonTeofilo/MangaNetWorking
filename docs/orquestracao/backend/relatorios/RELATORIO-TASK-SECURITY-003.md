# RELATORIO-TASK-SECURITY-003 — Hardening contra Java4Shell (CVE-2026-114938)

**Data:** 2026-11-25  
**Task Referência:** `docs/orquestracao/backend/tasks/TASK-SECURITY-003-JAVA4SHELL-HARDENING.md`  
**Escopo:** Hardening JVM em camadas contra exploração do HotSpot JIT C2 na intrínseca AVX-512 VBMI Base64  

---

## 1. Resumo da Entrega & Pensamento Crítico

Aplicada a mitigação recomendada para a vulnerabilidade crítica **CVE-2026-114938 (Java4Shell)** através da desativação das intrínsecas aceleradas por hardware de decodificação Base64 no HotSpot JIT.

> ⚠️ **Nota Técnica de Engenharia (Case-Sensitivity da JVM HotSpot):**  
> Na especificação original da tarefa constava a flag `-XX:-UseBase64Intrinsics`. A JVM HotSpot (OpenJDK / Eclipse Temurin) é estritamente *case-sensitive* para flags de produto, falhando a inicialização do fork do Surefire com:
> `Unrecognized VM option 'UseBase64Intrinsics'. Did you mean '(+/-)UseBASE64Intrinsics'?`  
> O OpenCode Backend identificou e aplicou a nomenclatura canônica oficial: **`-XX:-UseBASE64Intrinsics`**, validada diretamente no runtime Java 21 e 26.

---

## 2. Arquivos Modificados no Repositório MangaNetWorking

| Arquivo | Camada | Alteração |
|---------|--------|-----------|
| `backend/Dockerfile` | Produção / Runtime Container | `ENV JAVA_OPTS` atualizado com `-XX:-UseBASE64Intrinsics` |
| `docker-compose.yml` | Ambiente Local Dev | Adicionado `JAVA_TOOL_OPTIONS: "-XX:-UseBASE64Intrinsics"` sob `backend.environment` |
| `docker-compose.prod.yml` | Ambiente Produção Compose | Adicionado `JAVA_TOOL_OPTIONS: "-XX:-UseBASE64Intrinsics"` sob `backend.environment` |
| `backend/pom.xml` | Build & Testes Maven | Adicionado `-XX:-UseBASE64Intrinsics` no `<argLine>` do `maven-surefire-plugin` |
| `.github/workflows/ci.yml` | Pipeline de CI/CD | Adicionado `JAVA_TOOL_OPTIONS: "-XX:-UseBASE64Intrinsics"` no step de testes do job `backend-ci` |

---

## 3. Resultado da Execução dos Testes (`mvn -o test`)

Executado `mvn -o test` na raiz de `backend`:

```text
[INFO] Scanning for projects...
[INFO] ------------< com.manganetworking:manganetworking-backend >-------------
[INFO] Building MangaNetWorking Backend 1.0.0-SNAPSHOT
...
[INFO] -------------------------------------------------------
[INFO]  T E S T S
[INFO] -------------------------------------------------------
[INFO] Running com.manganetworking.config.exception.GlobalExceptionHandlerTest
...
[INFO] Results:
[INFO] 
[INFO] Tests run: 488, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  01:17 min
[INFO] Finished at: 2026-11-25T15:23:34-03:00
[INFO] ------------------------------------------------------------------------
```

---

## 4. Checklist de Critérios de Aceite

- [x] `backend/Dockerfile` contém `-XX:-UseBASE64Intrinsics` em `JAVA_OPTS`.
- [x] `docker-compose.yml` e `docker-compose.prod.yml` contêm `JAVA_TOOL_OPTIONS: "-XX:-UseBASE64Intrinsics"`.
- [x] `backend/pom.xml` inclui `-XX:-UseBASE64Intrinsics` no `maven-surefire-plugin`.
- [x] `.github/workflows/ci.yml` inclui a flag no pipeline de backend (`backend-ci`).
- [x] `mvn test` executado com 0 falhas e 0 erros (488/488 testes passando, 100% verde).

---

Assinado por: OpenCode Backend
