# Event Schema Registry Mini

Versiona un schema de evento, valida su compatibilidad backward y descubre en segundos qué
consumidores rompería un cambio, antes de publicarlo. Todo corre en tu navegador: sin cuentas,
sin backend propio, sin datos que salgan del dispositivo.

**Demo:** https://event-schema-registry-mini.pages.dev (se publica también en
`https://event-schema-registry-mini.alexcuesta.dev` cuando el dominio quede enlazado).

## El problema

Un cambio en un evento puede romper consumidores sin que el productor lo sepa: un campo que deja de
ser opcional, un tipo que cambia, un valor de enum que desaparece. Esta demo hace visible ese fallo
silencioso antes de que llegue a producción.

## Cómo probarlo (30-90s)

1. Abre la demo: verás un fixture precargado y el botón **"Ejecutar escenario"**.
2. Pulsa el botón: se calcula la compatibilidad backward de la versión candidata contra la versión
   base y qué consumidores declarados quedarían afectados.
3. Abre un hallazgo para ver su severidad, evidencia y sugerencia de corrección.
4. Cambia un campo del schema candidato (tipo, requerido, elimínalo) y vuelve a ejecutar: el
   resultado cambia en consecuencia.
5. Exporta la evidencia de la ejecución o el catálogo completo como backup (JSON descargable).

## Arquitectura

Aplicación 100% estática (Cloudflare Pages). Sin backend propio.

```
web (React + TS)  →  Web Worker (motor de dominio)  →  IndexedDB opcional
                          ↑
                     fixtures versionados
```

- `src/contracts` — tipos y validadores manuales de `contracts/input.schema.json` /
  `contracts/output.schema.json`. **No se usa `ajv` en runtime**: `ajv.compile()` genera código con
  `new Function(...)`, incompatible con la CSP estricta del proyecto (sin `unsafe-eval`). `ajv` solo
  se usa en `tests/contract` para comprobar que el validador manual no diverge del `.schema.json`.
- `src/domain` — reglas puras: compatibilidad backward, catálogo (`publishSchema`,
  `checkCompatibility`, `listAffectedConsumers`), límites, errores tipados.
- `src/worker` — ejecuta el motor fuera del hilo principal y soporta cancelación.
- `src/fixtures` — cinco escenarios versionados (ver abajo).
- `src/storage` — IndexedDB (persistencia opt-in) y export/import del catálogo completo.
- `src/ui` — React: banco de trabajo, resultado, grafo de impacto, privacidad, backup.

## Reglas de compatibilidad backward

Definición propia y simplificada (no es la de ningún registro real como Confluent Schema Registry;
tampoco implementa JSON Schema completo). Rompen compatibilidad: eliminar un campo requerido,
cambiar el tipo de un campo, eliminar un valor de enum en uso, o añadir un campo nuevo requerido.
Son seguros: añadir un campo opcional, relajar un campo a opcional, ampliar un enum. Ver
`src/domain/compatibility.ts` para el detalle exacto y por qué.

## Fixtures

| Fixture | Qué demuestra |
|---|---|
| `happy-path` | versión candidata compatible, ningún consumidor afectado |
| `invalid-input` | schema mal formado con varios paths inválidos señalados |
| `boundary` | exactamente 50 campos / 100 consumidores (el límite es inclusivo) |
| `adversarial` | nombres con HTML/script embebido, tratados siempre como texto plano |
| `dependency-down` | pide el modo real; el kill switch lo bloquea y sugiere el modo local |

## Comandos

```bash
pnpm install
pnpm dev          # servidor de desarrollo
pnpm build        # typecheck + build de producción
pnpm typecheck
pnpm lint
pnpm test         # unit + contrato + integración (Vitest)
pnpm test:e2e     # Playwright (recorrido principal + casos límite/adversariales + axe)
```

## Seguridad

- CSP restrictiva sin `unsafe-eval` (`public/_headers`), `X-Frame-Options: DENY`, `nosniff`,
  Referrer-Policy.
- Validación manual de contrato con límites de tamaño/profundidad/cantidad/tiempo
  (`src/domain/limits.ts`).
- Nunca se usa `innerHTML` con entrada del visitante ni se ejecuta código pegado; React escapa todo
  texto por defecto.
- Ningún payload, token ni cabecera se registra en consola o analítica.
- La exportación permite redactar notas/descripciones libres y usa el atributo `download` del
  navegador (equivalente del lado del cliente a `Content-Disposition: attachment`; una app estática
  sin respuesta HTTP propia no puede fijar esa cabecera en un archivo generado localmente, así que
  documentamos la diferencia en vez de afirmarla sin más).
- No hay adaptador real activo: el kill switch (`REAL_ADAPTER_ENABLED = false` en
  `src/domain/runner.ts`) está siempre apagado en esta demo.

## Accesibilidad

HTML nativo, landmarks, foco visible, `aria-live` para el estado de ejecución, formulario con
etiquetas explícitas, `prefers-reduced-motion` respetado, tabla nativa para el catálogo acumulado.
Verificado con `@axe-core/playwright` (cero violaciones serias/críticas) y navegación completa solo
con teclado en el E2E.

## Límites honestos

- No implementa JSON Schema completo: subconjunto propio (`type`, `properties`, `required`,
  `additionalProperties`, `enum` en campos string).
- Las reglas de compatibilidad son una definición propia, documentada, no la de un registro real.
- Máximo 50 campos por schema, 100 productores/consumidores, profundidad de payload 6, 1000
  hallazgos visibles, 5 MB por export.
- Sustituto de "5 pruebas observadas": no hubo usuarios humanos disponibles en este ciclo. En su
  lugar, `e2e/main.spec.ts` recorre el camino feliz (30/90s) y dos casos límite/adversariales de
  extremo a extremo en un navegador real. Es honesto decirlo así: no se inventan métricas de
  usuarios que no existieron.

## Decisiones

Ver `15-registro-decisiones.md` y el resto de la carpeta de especificación (`00`–`16`), que se
conserva en este repositorio como historial de diseño previo a la implementación.

## Persistencia y privacidad

Por defecto el catálogo vive solo en memoria y desaparece al recargar. El visitante puede optar por
guardarlo en IndexedDB (este dispositivo, opt-in) y borrarlo en cualquier momento con el botón
"Eliminar datos locales". Riesgo vigilado: pérdida de datos locales → export/import explícito del
catálogo completo como backup.
