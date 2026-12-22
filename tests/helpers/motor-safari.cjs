// Hace que las pruebas de Chromium usen WebKit, el motor de Safari y de todos los navegadores del iPhone.
// Se carga antes de cada prueba (node -r) cuando CASA_MOTOR=webkit; las pruebas no cambian.
// No es un iPhone real: no comprueba avisos, instalación en la pantalla de inicio ni el teclado de iOS.
const playwright = require("playwright");
const { webkit } = playwright;
// executablePath y args son de Chromium: WebKit no los entiende
const launch = ({ executablePath, args, ...options } = {}) => webkit.launch(options);
Object.defineProperty(playwright.chromium, "launch", { value: launch, configurable: true });
