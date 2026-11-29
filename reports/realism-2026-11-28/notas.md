# Qué cambió

Toda la máquina y el tractor salen ahora de geometría propia, generada por scripts. No hay ningún modelo externo,
ni público ni pago, ni marcas reales.

- **Generador paramétrico en Blender sin interfaz:** `npm run models:build -- --spec specs/umbral-ux.json`. Escribe 10 GLB, sus máscaras horneadas y el manifest en `public/models/umbral/`.
- **Importador CAD:** `npm run cad:import -- --in cliente.step --spec specs/cliente.json`. Produce exactamente los mismos archivos a partir del STEP o IGES del cliente.
- **Configurador:**
  1. Arranca con la geometría procedural, que sigue siendo el respaldo.
  2. Carga los LOD2 de la marca y los muestra con un fundido de 300 ms.
  3. Después carga los LOD0 y LOD1, con otro fundido.
  4. El tractor propio se carga en tiempo ocioso para Campo y Ruta.

# Presupuestos verificados por el generador

- **Cuerpo de siembra, peor combinación de opciones:** LOD0 7 980, LOD1 2 887, LOD2 757 triángulos (límites 8 000, 3 000 y 800).
- **Tractor:** LOD0 50 464, LOD1 24 336, LOD2 5 396 triángulos (límites 80 000, 25 000 y 8 000).
- **Bastidor y piezas fijas:** 39 k triángulos en el archivo, que incluye las 8 variantes de rueda. En escena se usan dos.
- **Cada tolva:** unos 2 000 triángulos.
- **Peso total de la marca:** 6,1 MB (GLB + máscaras KTX2). Se carga después de que la máquina procedural ya está en pantalla: hasta verla se transfieren menos de 2 MB.

# Pendientes de la revisión (Parte D)

- **Luz del Estudio:**
  - clave cálida a ~45° adelante a la izquierda, con sombra más definida;
  - relleno frío débil y contorno desde atrás;
  - entorno HDR bajado para que se note el contraste sol/sombra;
  - piso con degradé radial y sombra de contacto más marcada.
- **Hotspots y etiquetas 3D:** se ocultan con fundido durante el refinado (si el puntero está quieto), las capturas, el Resumen y el PDF.
- **Primera entrada a Campo:** el calentamiento espera a que lleguen las texturas de suelo, rastrojo y cielo y las sube con `initTexture` antes del cuadro oculto de Campo.
- **Agregar o quitar un surco:**
  - ya no reconstruye la máquina: cambia la cantidad de instancias y las matrices, y rehace sólo las mangueras;
  - los InstancedMesh se crean con la capacidad del máximo de surcos del modelo.
- **Calidad automática:**
  - no se juzga con la pestaña oculta o sin foco, ni en los primeros 3 s, ni sin animación continua;
  - baja enseguida y vuelve a subir sólo tras 10 s estables.
- **Bugs:**
  - **a)** Detenido en Campo: la velocidad es 0 y no hay avisos. La superposición se muestra sólo si redondea a más de 0,00 ha.
  - **b)** Por debajo de 1024 px, el panel en vivo de Campo deja libres "Comparar" y la tarjeta de precio.
  - **c)** Las cotas de Ruta se esquivan entre sí, no sólo de la UI.
  - **d)** La capacidad en vivo usa la misma fórmula y el mismo redondeo que la tarjeta: en régimen, el mismo valor.
  - **e)** El semáforo de ruta muestra ícono + "No apta" (el texto completo queda en el título).
  - **f)** Con `?debug=1`, r3f-perf va abajo a la izquierda.

# Qué no se pudo o no se verificó, y por qué

- **fps con GPU:** este entorno no tiene GPU. Chromium dibuja con SwiftShader a 1–3 fps, así que los fps y el "cuadro máximo" del benchmark no son representativos. Sí lo son las compilaciones, las subidas, las tareas largas y el peso. En una PC con GPU, `npm run bench` mide los fps reales y la meta de ningún cuadro >50 ms.
- **Tubo, lanza y plegado desde el CAD:** el importador los reconoce, pero el configurador sigue usando las piezas paramétricas. El largo del tubo depende de surcos y espaciado; un tubo de CAD tiene un largo fijo.
- **Variantes de opciones desde el CAD:** un STEP trae una sola combinación. Cada variante (cuchilla, dosificador, tapadora) necesita su propio STEP.
- **Pieza quitada en la prueba CAD:** además de los dos bulones internos, la limpieza quitó el vástago que corre por dentro del resorte de presión. Queda casi tapado por las espiras; es el comportamiento esperado de una prueba de visibilidad conservadora.
- **Despiece del cuerpo (vista de detalle):** usa las piezas GLB cuando están cargadas. Las direcciones de despiece vienen del generador; las de una importación CAD son nulas, porque el CAD no las trae.
- **Mapas de normales (UASTC):** el generador modela en geometría el dibujo de los neumáticos, la medida del flanco, las nervaduras y los bulones, así que no hizo falta generar mapas de normales. La microtextura de goma y metal sigue siendo la textura que ya tenía el proyecto.

# Benchmark: lectura de los números

- **Mismo entorno que la medición anterior:** nube, sin GPU, SwiftShader. Comparación completa en `bench/comparacion-realismo.md`.
- **Triángulos por cuadro:** bajan de 1,38 M a 816 k. El cuerpo de siembra LOD0 pasa de ~42 k (procedural) a ≤ 8 k (generado).
- **Draw calls:** de 482 a 454.
- **Peso hasta ver la máquina:** casi igual, 1,46 → 1,48 MB. La biblioteca GLB se carga después.
- **Acciones de los pasos:** la tarea más larga baja o queda igual en todas.
- **Tarea nueva de 2,9 s en la primera acción (escritorio; 1,9 s en celular):** es el reemplazo de la máquina procedural por la GLB.
  - El perfil de CPU muestra menos de 0,2 s de JavaScript; el resto es trabajo nativo del rasterizador por software (compilar sin `KHR_parallel_shader_compile` y copiar el cuadro para el fundido).
  - Con GPU, esa compilación es asíncrona y la copia es GPU→GPU.
  - Hay que confirmarlo con `npm run bench` en una PC con GPU.
