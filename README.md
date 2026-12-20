# Gestión Trasteros

Programa de gestión de los centros **Solomotos**, **Hippobox** y **MiTrastero**: clientes, contratos, facturación, cobros, caja, remesas SEPA, justificantes, lista de espera y WhatsApp.

**Dirección de uso:** https://gestiontrasteros.github.io/gestion-trasteros/

Para entrar hace falta un usuario dado de alta por la administradora. Los datos se guardan en Supabase (base de datos en la UE) y cada usuario solo ve los centros que tiene autorizados.

## Estructura

| Ruta | Contenido |
|---|---|
| `index.html`, `manifest.webmanifest`, `icono-*.png` | Versión publicada (se generan con `codigo/build.py`; no editar a mano) |
| `codigo/app.js` | Lógica del programa |
| `codigo/nube.js` | Conexión con Supabase: entrada, permisos, guardado, avisos en tiempo real, copia semanal |
| `codigo/plantilla.html` | Pantallas y estilos (incluye jsPDF, pdf-lib y lz-string) |
| `codigo/lib/` | supabase-js 2.119.2 (MIT) |
| `codigo/recursos/` | Icono, logo, planos de los centros y posiciones de los campos de los PDF |
| `codigo/sql/` | Estructura de la base de datos de Supabase |
| `codigo/pruebas/` | Pruebas automáticas con una base de datos simulada |

## Lo que NO está en este repositorio (a propósito)

- **Firma y modelos de contrato/factura:** están en la tabla privada `recursos` de Supabase. Para generar las versiones instalables hay que ponerlos en `codigo/privado/` (excluida por `.gitignore`).
- **Datos de clientes, contratos y facturas:** solo en Supabase y en las copias de seguridad de la administradora.

## Actualizar la web

```
cd codigo
python3 build.py      # regenera index.html en la raíz
git add -A && git commit -m "Descripción del cambio" && git push
```
GitHub Pages publica el cambio en uno o dos minutos.
