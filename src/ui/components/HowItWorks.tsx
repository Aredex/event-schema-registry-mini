export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="panel">
      <h2 id="how-heading">Cómo funciona</h2>
      <p>
        Todo el motor es TypeScript puro que corre dentro de un Web Worker en tu navegador. No hay backend: la
        entrada y la salida siguen un contrato fijo (<code>contracts/input.schema.json</code> y{' '}
        <code>contracts/output.schema.json</code>), validado a mano en tiempo de ejecución (sin <code>ajv</code> en
        el bundle, para poder mantener una CSP estricta sin <code>unsafe-eval</code>).
      </p>
      <h3>Reglas de compatibilidad backward</h3>
      <p>
        Definición propia y simplificada, pensada para explicarse en menos de un minuto: un campo requerido que
        desaparece, un cambio de tipo, un valor de enum eliminado o un campo nuevo obligatorio rompen
        compatibilidad. Añadir campos opcionales, relajar un campo a opcional o ampliar un enum son cambios
        seguros. No implementa el estándar JSON Schema completo ni las reglas de ningún registro real (p. ej.
        Confluent Schema Registry): es una demostración honesta de la idea, no un sustituto de esas herramientas.
      </p>
      <h3>Límites aplicados</h3>
      <ul>
        <li>Máximo 50 campos por schema, 100 productores y 100 consumidores por escenario.</li>
        <li>Profundidad máxima de payload: 6 niveles.</li>
        <li>Máximo 1000 hallazgos visibles por ejecución (el resto se trunca de forma explícita).</li>
        <li>Export del catálogo limitado a 5 MB.</li>
      </ul>
      <h3>Arquitectura</h3>
      <p>
        <code>web</code> (React + TypeScript) orquesta la interacción; <code>domain</code> contiene las reglas
        puras (compatibilidad, catálogo, límites); <code>worker</code> ejecuta el motor fuera del hilo principal y
        permite cancelar; <code>fixtures</code> trae los cinco escenarios versionados; <code>contracts</code> fija
        los schemas de entrada/salida. Persistencia opcional en IndexedDB, siempre local.
      </p>
    </section>
  );
}
