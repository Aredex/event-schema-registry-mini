<!-- generated-by: $proyecto-portafolio; date: 2026-08-14 -->
# 13 · Presentación de portafolio

**Proyecto:** Event Schema Registry Mini  
**Decisión:** GO  
**Versión del paquete:** 0.1 · 2026-08-14

## Titular

**Event Schema Registry Mini: Une compatibilidad estructural con un grafo pequeño de impacto.**

## Estado real de implementación (post-lanzamiento v1.0.0)

- **Producción:** https://event-schema-registry-mini.pages.dev (activo, smoke test manual con
  Playwright confirmó carga, ejecución del escenario y cero errores de consola). Quedará también en
  `https://event-schema-registry-mini.alexcuesta.dev` cuando el orquestador del portafolio adjunte el
  dominio (fuera del alcance de este repositorio).
- **Repositorio:** https://github.com/Aredex/event-schema-registry-mini, tag `v1.0.0`.
- **CI:** GitHub Actions en verde (`quality`: lint, typecheck, 80 tests unit/contrato/integración,
  build; `e2e`: 7 tests Playwright incluyendo axe y navegación solo con teclado).
- **Sustituto de "5 pruebas observadas":** no hubo usuarios humanos disponibles en este ciclo de
  ejecución autónoma. En su lugar, `e2e/main.spec.ts` automatiza el recorrido feliz de 30/90s
  (ejecutar el fixture, abrir un hallazgo, cambiar un campo del schema candidato, exportar la
  evidencia) más dos casos límite/adversariales (entrada inválida con varios paths señalados, y
  entrada hostil con HTML/script embebido tratada siempre como texto) y una comprobación de
  cancelación. Los 7 casos pasan contra un build de producción real. Esto es honesto: sustituye la
  validación con usuarios, no la reemplaza con una afirmación de éxito de usuarios inventada.

## Caso de estudio

1. Problema: un cambio en un evento puede romper consumidores sin que el productor lo sepa.
2. Restricción: demostrarlo sin VPS, datos privados ni dependencia permanente.
3. Decisión: La aplicación es estática: lógica en TypeScript dentro del navegador, procesamiento pesado en Web Worker y persistencia opcional local. No existe backend público ni datos enviados fuera del dispositivo.
4. Prueba: acción pública, fixtures adversariales, contratos y suite reproducible.
5. Resultado: publicar solo métricas obtenidas después de pruebas reales.

## Guion de demo (60–90 s)

- **0–10 s:** “Este proyecto hace visible un fallo que normalmente aparece tarde.”
- **10–30 s:** ejecutar fixture: versionar un schema y ver productores, consumidores y cambios incompatibles afectados.
- **30–55 s:** abrir una decisión, su evidencia y corrección.
- **55–75 s:** cambiar un parámetro y demostrar resultado distinto.
- **75–90 s:** mostrar contratos, pruebas y arquitectura sin VPS.

## Capturas

1. Workbench antes de ejecutar.
2. Resultado con evidencia abierta.
3. Caso adversarial o comparación.
4. Diagrama de arquitectura.
5. Test/contrato que prueba la promesa central.

## README público

Problema, demo, inicio local, arquitectura, fixtures, comandos, seguridad, accesibilidad, límites honestos y decisiones. Evitar badges sin valor y listas de tecnologías sin explicar decisiones.

## Textos reutilizables

### Malt

“Diseñé Event Schema Registry Mini, una demo interactiva para un cambio en un evento puede romper consumidores sin que el productor lo sepa. Incluye React, TypeScript, JSON Schema, escenarios reproducibles y despliegue sin servidor dedicado.”

### Upwork

“Tengo una muestra pública relacionada: Event Schema Registry Mini. Permite versionar un schema y ver productores, consumidores y cambios incompatibles afectados e incluye contratos, casos adversariales y pruebas. Puedo compartir el enlace y explicar qué parte se adapta a su alcance.”

### LinkedIn

“Convertí un problema difícil de enseñar —un cambio en un evento puede romper consumidores sin que el productor lo sepa— en una demo que se puede probar en menos de 90 segundos. Próximamente publicaré decisiones, fallos encontrados y evidencia reproducible; no métricas inventadas.”
