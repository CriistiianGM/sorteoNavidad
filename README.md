# Bombo · Lotería de Navidad 2026

Comprobador **no oficial** del Sorteo Extraordinario de Navidad del **22 de diciembre de 2026**.

- Apunta tus décimos y participaciones (número, importe que juegas, de dónde viene) en una o varias cuentas.
- Durante el sorteo la página consulta la lista de premios cada 30 segundos y comprueba todos tus números a la vez: Gordo, segundo, tercero, cuartos, quintos, pedrea, aproximaciones, centenas, dos últimas cifras y reintegro.
- Muestra el porcentaje del sorteo cantado (sobre las 1.807 bolas de premio) y lo que llevas ganado, en bruto y neto tras Hacienda.
- Experiencia: splash de entrada (una bola dorada rodeada por un chorro de oro en espiral), una “película” 3D controlada por el scroll que entra en el bombo y lanza etiquetas, y un carrusel 3D con tus décimos que se revela con un círculo.
- **Ensayo**: reproduce el sorteo de 2025 a cámara rápida para probarlo todo antes del día.

Tus números se guardan solo en el navegador (`localStorage`). Para pasarlos a otro dispositivo usa “Copiar enlace de esta cuenta”.

## Datos

La web oficial bloquea las peticiones automáticas y la API de El País ya no funciona, así que los resultados se leen de
[api-loteria.pabloclementeperez.com](https://github.com/pclemente/NumerosLoteriaNavidad), una API abierta que recoge lo
que publica RTVE y se refresca cada pocos minutos durante el sorteo. Comprueba siempre tu décimo en la lista oficial antes de cobrar.

## Ejecutar

Es una web estática sin compilación:

```sh
python3 -m http.server 8000   # y abre http://localhost:8000
```

Para publicarla, activa GitHub Pages en *Settings → Pages → Deploy from a branch → main / (root)*.

## Estructura

- `index.html`, `assets/css/styles.css`
- `assets/js/engine.js`: reglas de premios, impuestos y números en palabras
- `assets/js/data.js`: lectura de la API y simulación del ensayo
- `assets/js/splash.js`: animación de entrada (canvas 2D)
- `assets/js/film.js`: bombo 3D y película controlada por el scroll (Three.js)
- `assets/js/ring.js`: carrusel 3D de décimos con la línea luminosa (Three.js)
- `assets/js/decimo.js`: dibujo del décimo decorativo (canvas) usado en la escena, el carrusel y la lista
- `assets/js/app.js`: interfaz, cuentas, datos en vivo y coreografía del scroll
- `data/navidad-2025.json`: resultados de 2025 para el ensayo

## Créditos de imágenes

- *Adoración de los pastores*, Bartolomé Esteban Murillo (dominio público, Wikimedia Commons / Museo del Prado).
- HDRI `christmas_photo_studio_04` y texturas `marble_01`, `white_maple_veneer`, `velour_velvet` de [Poly Haven](https://polyhaven.com) (CC0).
- Los décimos son reproducciones decorativas sin valor; no se usan logotipos oficiales. Comprobador no oficial.
