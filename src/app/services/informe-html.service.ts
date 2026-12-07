// *****************************************************************************
// InformeHtmlService — prepara el documento independiente que imprimirá
// Puppeteer. Se mantiene separado de InformeService para que la comunicación
// HTTP y la plantilla del informe tengan responsabilidades distintas.
//
// Este servicio no muestra el HTML en una pantalla Angular. Devuelve un string
// con un documento completo porque el backend recibirá ese string y lo cargará
// en una página de Chromium antes de convertirlo en PDF.
// *****************************************************************************
import { Injectable } from '@angular/core';
import { Restaurante } from '../interface/restaurante';

// Estos datos describen los filtros que se mostrarán en la cabecera del PDF.
// La interfaz solo existe durante la comprobación de TypeScript: al ejecutar
// la aplicación no se crea ningún objeto adicional por haberla declarado.
export interface FiltrosInforme {
  busqueda: string;
  territorios: string[];
  localidades: string[];
}

@Injectable({ providedIn: 'root' })
export class InformeHtmlService {
  // El HTML incluye sus propios estilos porque Puppeteer no puede reutilizar
  // directamente los estilos SCSS encapsulados de Angular/Ionic. El método es
  // público porque InformeService lo utiliza como paso de su flujo de exportación.
  construirHTML(
    restaurantes: Restaurante[],
    imagenes: Record<string, string>,
    filtros: FiltrosInforme
  ): string {
    // Añado constante fecha para mantener más limipio el html, pero se podría meter directamente
    // dentro del html algo como: Generado el ${new Date().toLocaleDateString('es-ES')}.
    // En InformeService (new Date().toISOString().slice(0, 10)) obtenemos formato ISO (2026-12-06), 
    // que es ideal para nombres de archivo porque no lleva barras / y queda ordenado alfabéticamente.
    // Para texto visible dentro del PDF (Generado el XX/XX/XXXX), new Date().toLocaleDateString('es-ES') 
    // ya da 06/12/2026.
    const fecha = new Date().toLocaleDateString('es-ES');

    // DONE - Construir un documento HTML autónomo que pueda cargar Puppeteer.
    // Cada restaurante se convierte en una fila de la tabla. El operador ?? ''
    // evita escribir "null" o "undefined" si un campo no tiene valor.
    // Aquí dibujaríamos el tr de cada restaurante, luego la mostraremos en el return
    const filas = restaurantes.map(r => `
      <tr>
        <td>${r.documentName ?? ''}</td>
        <td>${r.territory ?? ''}</td>
        <td>${r.locality ?? ''}</td>
        <td>${r.restorationType ?? ''}</td>
        <td>${r.michelinStar ?? 0}</td>
        <td>${r.repsolSun ?? 0}</td>
      </tr>
    `).join('');

    // DONE - Definir los títulos y recorrer las imágenes Base64 para crear las
    // figuras que se mostrarán en la sección de gráficos.
    // Las claves coinciden con las imágenes generadas por Chart.js. Mantener
    // este contrato permite añadir gráficos sin pasar títulos por separado.
    // Los nombres coinciden con los nombres que hemos puesto en la variable configuraciones
    // del método obtenerImagenes, de esta manera sabemos qué título poner a cada gráfica
    const titulosGraficos: Record<string, string> = {
      //Título para bar chart vertical
      territorios: 'Restaurantes por territorio',

      //Título para line chart
      distinciones: 'Distinciones gastronómicas por territorio',

      //Título para bar chart horizontal
      tipos: 'Restaurantes por tipo de establecimiento',

      //Título para doughnut chart
      localidades: 'Restaurantes por localidad'
    };
    // TODO DONE 
    // Object.entries() recorre el mapa de imágenes y genera una figura por
    // cada gráfico, usando la cadena Base64 directamente como src.
    const graficos = Object.entries(imagenes)
      .map(([clave, src]) => `
        <figure class="grafico">
          <img src="${src}" alt="${titulosGraficos[clave] ?? 'Gráfica del informe'}" />
          <figcaption>${titulosGraficos[clave] ?? 'Gráfica del informe'}</figcaption>
        </figure>
      `)
      .join('');

    // DONE -
    // Solo se muestran los filtros que tienen contenido; si no hay ninguno,
    // el PDF indica expresamente que contiene todos los restaurantes. El type
    // predicate del filter permite que TypeScript trate el resultado como
    // string[] y no como una mezcla de string y valores falsy.
    // Primero creamos un array con los filtros aplicados para después crear resumenFiltros.
    // const filtrosAplicados: string[] = []; lleva los corchetes de la derecha vacíos porque empieza como 
    // un array vacío y los elementos se van añadiendo después con .push(...) según qué filtros 
    // haya activado el usuario. Si no ha activado ninguno, filtrosAplicados se queda vacío 
    // (length === 0) y así sabemos que tenemos que mostrar el texto de sin filtros.
    const filtrosAplicados: string[] = [];

    if (filtros.busqueda?.trim()) {
      filtrosAplicados.push(`Búsqueda: "${filtros.busqueda.trim()}"`);
    }
    if (filtros.territorios?.length) {
      filtrosAplicados.push(`Territorios: ${filtros.territorios.join(', ')}`);
    }
    if (filtros.localidades?.length) {
      filtrosAplicados.push(`Localidades: ${filtros.localidades.join(', ')}`);
    }

    // No es const resumenFiltros porque, en JavaScript y TypeScript,
    // una constante no se puede reasignar (con const daría error)
    let resumenFiltros = '<p class="filtros">Todos los restaurantes (sin filtros)</p>';
    if (filtrosAplicados.length > 0) {
      resumenFiltros = `<p class="filtros">Filtros aplicados: ${filtrosAplicados.join(' · ')}</p>`;
    }

    // DONE - Completar los estilos de impresión, portada, filtros, tabla y
    // sección de gráficos del documento PDF.
    // La plantilla es un template literal para poder insertar datos dinámicos
    // sin construir el documento mediante concatenaciones independientes.
    // El CSS se incluye aquí porque este HTML se renderizará fuera de Angular.
    return `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>Informe Guía Restaurantes Euskadi</title>
        <style>
          <!-- DONE - Añadir clases para darle estilo a nuestro pdf --> 
          @page {
            size: A4;
            margin: 15mm;
          }
          body {
            font-family: Arial, sans-serif;
            font-size: 12px;
            color: #222;
            margin: 0;
          }
          .portada {
            border-bottom: 2px solid #3880ff;
            padding-bottom: 10px;
            margin-bottom: 14px;
          }
          .portada h1 {
            margin: 0 0 6px 0;
            font-size: 22px;
          }
          .filtros {
            background: #f4f4f4;
            padding: 8px 10px;
            margin-bottom: 16px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
            font-size: 11px;
          }
         /* display: table-header-group: 
            Cuando una tabla ocupa dos o más páginas 
            en el PDF, hace que el <thead> (la fila de cabeceras) 
            se repita automáticamente arriba de cada nueva página 
            donde continúe la tabla. */
          thead {
            display: table-header-group;
          }
         /* break-inside: avoid y page-break-inside: avoid
            indican al motor de impresión (Chromium/Puppeteer) que 
            no parta un elemento a la mitad entre dos páginas:
            En tr: evita que una fila de restaurante quede cortada 
            con la mitad superior al final de una página y la mitad 
            inferior al principio de la siguiente.
            En .grafico: evita que el título o una parte de la imagen 
            de una gráfica quede partida entre dos páginas.
            Se ponen las dos propiedades juntas porque break-inside es 
            la sintaxis estándar actual de CSS y page-break-inside es 
            la propiedad antigua equivalente que muchos motores de renderizado 
            siguen soportando por compatibilidad. */
          tr, .grafico {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          th, td {
            border: 1px solid #ccc;
            padding: 6px;
            text-align: left;
          }
          th {
            background: #eef2f7;
          }
          .seccion-graficos {
            break-before: page;
            page-break-before: always;
          }
          .grid-graficos {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 14px;
          }
          .grafico {
            margin: 0;
            border: 1px solid #ddd;
            padding: 8px;
          }
          .grafico img {
            width: 100%;
            height: auto;
            display: block;
          }
          .grafico figcaption {
            margin-top: 6px;
            text-align: center;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
      <!-- DONE - Añadir el contenido del PDF
        -- Añadir texto: Guía Euskadi · Generado el XX/XX/XXXX · XX restaurantes
        -- resumenFiltros
        -- filas
        -- graficos
        -->
        <header class="portada">
          <h1>Informe de Restaurantes</h1>
          <p>Guía Euskadi · Generado el ${fecha} · ${restaurantes.length} restaurantes</p>
        </header>
        
        ${resumenFiltros}

        <section>
          <h2>Listado de restaurantes</h2>
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Territorio</th>
                <th>Localidad</th>
                <th>Tipo</th>
                <th>Michelin</th>
                <th>Repsol</th>
              </tr>
            </thead>
            <tbody>
              ${filas}
            </tbody>
          </table>
        </section>

        <section class="seccion-graficos">
          <h2>Gráficos</h2>
          <div class="grid-graficos">
            ${graficos}
          </div>
        </section>
      </body>
      </html>
    `;
  }
}