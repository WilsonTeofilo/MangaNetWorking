# TASK-SECURITY-003 — Hardening contra Java4Shell (CVE-2026-114938)

## Contexto & Motivação
Em 17 de novembro de 2026, foi divulgada a falha crítica **CVE-2026-114938** (apelidada de **Java4Shell**), que afeta o HotSpot JIT C2 na rotina intrínseca acelerada por hardware de decodificação Base64 (`java.util.Base64.Decoder`) em processadores x86-64 com instruções AVX-512 VBMI (Intel Ice Lake/Sapphire Rapids e AMD Zen 4 ou posteriores).
A vulnerabilidade permite corrupção de memória e potencial RCE (*Remote Code Execution*) não autenticado ou negação de serviço ao processar entradas Base64 malformadas.

Para garantir blindagem completa em camadas (*Defense in Depth*) em todos os ambientes do MangaNetWorking (desenvolvimento local, testes automatizados, CI/CD e produção), aplicaremos a mitigação oficial recomendada via flag JVM `-XX:-UseBase64Intrinsics`.

## Objetivos da Tarefa
1. **`backend/Dockerfile`**:
   - Atualizar a variável de ambiente `JAVA_OPTS` para incluir `-XX:-UseBase64Intrinsics`:
     ```dockerfile
     ENV JAVA_OPTS="-XX:+UseG1GC -XX:MaxRAMPercentage=75 -XX:-UseBase64Intrinsics -Djava.security.egd=file:/dev/./urandom"
     ```
2. **`docker-compose.yml` e `docker-compose.prod.yml`**:
   - Adicionar a variável de ambiente `JAVA_TOOL_OPTIONS: "-XX:-UseBase64Intrinsics"` no serviço `backend` em ambos os arquivos Compose.
3. **`backend/pom.xml`**:
   - No plugin `maven-surefire-plugin`, atualizar a tag `<argLine>` para conter a flag:
     ```xml
     <argLine>-Dnet.bytebuddy.experimental=true -XX:+EnableDynamicAgentLoading -XX:-UseBase64Intrinsics</argLine>
     ```
4. **`.github/workflows/ci.yml`**:
   - No job `backend-ci`, adicionar `JAVA_TOOL_OPTIONS: "-XX:-UseBase64Intrinsics"` no step do Maven.
5. **Validação**:
   - Executar `mvn test` no backend para certificar que a JVM inicializa normalmente com a flag e que todos os 488 testes permanecem 100% verdes.

## Critérios de Aceite
- [ ] `backend/Dockerfile` contém `-XX:-UseBase64Intrinsics` em `JAVA_OPTS`.
- [ ] `docker-compose.yml` e `docker-compose.prod.yml` contêm `JAVA_TOOL_OPTIONS: "-XX:-UseBase64Intrinsics"`.
- [ ] `backend/pom.xml` inclui `-XX:-UseBase64Intrinsics` no `maven-surefire-plugin`.
- [ ] `.github/workflows/ci.yml` inclui a flag no pipeline de backend.
- [ ] `mvn test` executado com 0 falhas e 0 erros.

---
*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
