# Bombo · Lotería de Navidad 2026

Comprobador **no oficial** del Sorteo Extraordinario de Navidad del **22 de diciembre de 2026**.

- Apunta tus décimos y participaciones (número, importe que juegas, de dónde viene) en una o varias cuentas.
- Durante el sorteo la página consulta la lista de premios cada 30 segundos y comprueba todos tus números a la vez: Gordo, segundo, tercero, cuartos, quintos, pedrea, aproximaciones, centenas, dos últimas cifras y reintegro.
- Muestra el porcentaje del sorteo cantado (sobre las 1.807 bolas de premio), un bombo 3D en tiempo real que suelta una bola por cada premio y lo que llevas ganado, en bruto y neto tras Hacienda.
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
- `assets/js/bombo.js`: bombo 3D (Three.js)
- `assets/js/app.js`: interfaz, cuentas y animaciones (GSAP + ScrollTrigger)
- `data/navidad-2025.json`: resultados de 2025 para el ensayo
