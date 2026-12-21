-- Asistente de correo y WhatsApp de Gestión Trasteros
-- gestiontrasteros://enviar?manifiesto=<fichero.json en Descargas>   → envía con Mail cada correo con su PDF
-- gestiontrasteros://whatsapp?manifiesto=<fichero.json en Descargas> → envía con WhatsApp (aplicación del Mac) cada mensaje
-- gestiontrasteros://whatsapp?datos=<lista JSON>                       → igual, con la lista dentro del enlace
use AppleScript version "2.4"
use framework "Foundation"
use scripting additions

on run
	display dialog "El asistente de correo de Gestión Trasteros está instalado." & return & return & "Se usa automáticamente desde la aplicación Gestión Trasteros." buttons {"Aceptar"} default button 1 with title "Gestión Trasteros"
end run

on open location theURL
	set descargas to POSIX path of (path to downloads folder)
	set comps to current application's NSURLComponents's componentsWithString:theURL
	set manifiesto to ""
	set datosTxt to ""
	try
		set qitems to comps's queryItems()
		repeat with i from 0 to ((qitems's |count|()) - 1)
			set qi to (qitems's objectAtIndex:i)
			if ((qi's |name|()) as text) is "manifiesto" then set manifiesto to ((qi's value()) as text)
			if ((qi's |name|()) as text) is "datos" then set datosTxt to ((qi's value()) as text)
		end repeat
	end try
	set accion to ""
	try
		set accion to (comps's |host|()) as text
	end try
	if datosTxt is not "" then
		-- la lista viene dentro del enlace (no hace falta ningún fichero en Descargas)
		set datosMan to (current application's NSString's stringWithString:datosTxt)'s dataUsingEncoding:(current application's NSUTF8StringEncoding)
	else
		if manifiesto is "" then return
		set rutaMan to descargas & manifiesto
		if not my esperarFichero(rutaMan) then
			display alert "Gestión Trasteros" message "No se encuentra el fichero de envío: " & rutaMan
			return
		end if
		set datosMan to current application's NSData's dataWithContentsOfFile:rutaMan
	end if
	set lista to (current application's NSJSONSerialization's JSONObjectWithData:datosMan options:0 |error|:(missing value))
	if lista is missing value then
		display alert "Gestión Trasteros" message "No se ha podido leer la lista de envío."
		return
	end if
	if accion is "whatsapp" then
		my enviarWhatsApp(lista)
		return
	end if
	set enviados to 0
	set fallos to {}
	repeat with i from 0 to ((lista's |count|()) - 1)
		set elem to (lista's objectAtIndex:i)
		set para to ((elem's objectForKey:"para") as text)
		set asunto to ((elem's objectForKey:"asunto") as text)
		set cuerpo to ((elem's objectForKey:"texto") as text)
		set fichero to ((elem's objectForKey:"fichero") as text)
		set ruta to descargas & fichero
		try
			if not my esperarFichero(ruta) then error "no se encuentra el PDF " & fichero
			tell application "Mail"
				set m to make new outgoing message with properties {subject:asunto, content:cuerpo & return & return, visible:false}
				tell m to make new to recipient at end of to recipients with properties {address:para}
				tell content of m to make new attachment with properties {file name:((POSIX file ruta) as alias)} at after last paragraph
				delay 1.5
				send m
			end tell
			set enviados to enviados + 1
			delay 1
		on error errMsg
			set end of fallos to (para & ": " & errMsg)
		end try
	end repeat
	if (count of fallos) = 0 then
		display notification ("Enviados " & enviados & " correo(s) correctamente.") with title "Gestión Trasteros"
	else
		set AppleScript's text item delimiters to return
		display alert "Gestión Trasteros" message ("Enviados: " & enviados & return & "No enviados: " & (count of fallos) & return & return & (fallos as text))
	end if
end open location

on esperarFichero(ruta)
	set fm to current application's NSFileManager's defaultManager()
	repeat 60 times
		if (fm's fileExistsAtPath:ruta) as boolean then
			delay 0.5
			return true
		end if
		delay 0.5
	end repeat
	return false
end esperarFichero

-- Envía los mensajes de WhatsApp uno a uno: abre el chat con el texto escrito y pulsa Intro.
on enviarWhatsApp(lista)
	set total to (lista's |count|()) as integer
	if total = 0 then return
	try
		display dialog "Se van a enviar " & total & " mensaje(s) de WhatsApp." & return & return & "Mientras dure el envío (unos " & (round (total * 10 / 60) rounding up) & " min) no use el teclado ni el ratón." & return & return & "Para pararlo: pulse Cancelar en el aviso que aparece cada 10 mensajes." buttons {"Cancelar", "Empezar"} default button 2 with title "Gestión Trasteros · WhatsApp" with icon note
	on error
		return
	end try
	set enviados to 0
	set fallos to {}
	set portapapeles to ""
	try
		set portapapeles to (the clipboard as text)
	end try
	repeat with i from 0 to (total - 1)
		set elem to (lista's objectAtIndex:i)
		set nombre to ((elem's objectForKey:"nombre") as text)
		set enlace to ((elem's objectForKey:"url") as text)
		set texto to ""
		try
			set texto to ((elem's objectForKey:"texto") as text)
		end try
		if texto is "missing value" then set texto to ""
		try
			open location enlace
			if i = 0 then
				delay 6
			else
				delay 3.5
			end if
			tell application "WhatsApp" to activate
			delay 1.5
			tell application "System Events"
				set delante to name of first application process whose frontmost is true
				if delante is not "WhatsApp" then error "WhatsApp no estaba en primer plano"
				if texto is not "" then
					-- se escribe el mensaje pegándolo (WhatsApp del Mac a veces no rellena el texto del enlace)
					keystroke "a" using command down
					delay 0.2
					set the clipboard to texto
					delay 0.3
					keystroke "v" using command down
					delay 0.8
				end if
				key code 36
			end tell
			set enviados to enviados + 1
		on error errMsg
			set end of fallos to (nombre & ": " & errMsg)
		end try
		-- pausa variable entre mensajes para no parecer un envío masivo automático
		delay (4 + (random number from 0 to 40) / 10)
		if ((i + 1) mod 10 = 0) and (i + 1 < total) then
			try
				display dialog "Enviados " & enviados & " de " & total & "." & return & "¿Continuar?" buttons {"Parar", "Continuar"} default button 2 giving up after 8 with title "Gestión Trasteros · WhatsApp"
				if button returned of result is "Parar" then exit repeat
			end try
		end if
	end repeat
	try
		set the clipboard to portapapeles
	end try
	if (count of fallos) = 0 then
		display notification ("Enviados " & enviados & " mensaje(s) de WhatsApp.") with title "Gestión Trasteros"
	else
		set AppleScript's text item delimiters to return
		display alert "Gestión Trasteros · WhatsApp" message ("Enviados: " & enviados & return & "Con problemas: " & (count of fallos) & return & return & (fallos as text) & return & return & "Si dice que WhatsApp no estaba en primer plano o no se pulsó Intro, revise en Ajustes del Sistema → Privacidad y seguridad → Accesibilidad que «Gestion Trasteros Correo» está activado.")
	end if
end enviarWhatsApp
