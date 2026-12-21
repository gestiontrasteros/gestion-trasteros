#!/bin/bash
# Instala el asistente de correo de Gestión Trasteros (una sola vez)
DIR="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/Applications"
APP="$DEST/Gestion Trasteros Correo.app"
PB=/usr/libexec/PlistBuddy
echo ""
echo "Instalando el asistente de correo de Gestión Trasteros..."
mkdir -p "$DEST"
rm -rf "$APP"
if ! osacompile -o "$APP" "$DIR/Gestion Trasteros Correo.applescript"; then
  echo "ERROR: no se pudo crear el asistente."; read -n 1 -s -r -p "Pulse una tecla para cerrar"; exit 1
fi
PL="$APP/Contents/Info.plist"
$PB -c "Set :CFBundleIdentifier es.trasteros.correo" "$PL" 2>/dev/null || $PB -c "Add :CFBundleIdentifier string es.trasteros.correo" "$PL"
$PB -c "Delete :CFBundleURLTypes" "$PL" 2>/dev/null
$PB -c "Add :CFBundleURLTypes array" "$PL"
$PB -c "Add :CFBundleURLTypes:0 dict" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLName string Gestion Trasteros Correo" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string gestiontrasteros" "$PL"
$PB -c "Add :NSAppleEventsUsageDescription string Gestión Trasteros necesita usar Mail y WhatsApp para enviar contratos, facturas y mensajes." "$PL" 2>/dev/null
codesign --force --deep -s - "$APP" 2>/dev/null
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
xattr -dr com.apple.quarantine "$APP" 2>/dev/null
open "$APP"
echo ""
echo "Asistente instalado en: $APP"
echo ""
echo "Para el envío automático de WhatsApp: la primera vez el Mac pedirá permiso de"
echo "Accesibilidad para «Gestion Trasteros Correo». Concédalo en Ajustes del Sistema →"
echo "Privacidad y seguridad → Accesibilidad (active el interruptor)."
echo "Ya puede cerrar esta ventana."
read -n 1 -s -r -p "Pulse una tecla para cerrar"
