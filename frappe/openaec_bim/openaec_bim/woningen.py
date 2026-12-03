"""De uitbreiding Woningen: de wijk van een project (kavels, woningtypes en hun opties) als één JSON-document.

De viewer tekent en rekent; hier staat alleen de opslag. Lezen mag wie de modelmap mag lezen, bewaren wie erin mag
schrijven. Bewaren gaat met de revisie die geladen was: heeft iemand anders intussen bewaard, dan weigert het met de
foutcode `revisie_verouderd` en blijft de wijk zoals hij was. In het auditlog komt per bewaring een regel met de
aantallen, niet de hele wijk.
"""

import json

import frappe
from frappe import _
from frappe.utils import cint

from openaec_bim import audit, issues

PROJECT = "BIM Project"
MAX_BYTES = 2 * 1024 * 1024
# Dezelfde grenzen als de viewer (viewer/src/extensions/woningen/wijk.ts) en de lokale server van de kern.
MAX_KAVELS = 2000
MAX_TYPES = 100


def _weiger(melding: str, foutcode: str, uitzondering=frappe.ValidationError):
	from openaec_storage.rechten import weiger

	weiger(melding, foutcode, uitzondering)


def controleer(wijk) -> str:
	"""De wijk als JSON-tekst, of een weigering: een object, met `types` en `kavels` als lijsten van objecten binnen de
	grenzen. De inhoud van een kavel of type leest de viewer zelf na (`leesWijk`)."""
	if not isinstance(wijk, dict):
		_weiger(_("De wijk is geen object."), "wijk_ongeldig")
	for veld, grens in (("types", MAX_TYPES), ("kavels", MAX_KAVELS)):
		lijst = wijk.get(veld, [])
		if not isinstance(lijst, list) or len(lijst) > grens or not all(isinstance(item, dict) for item in lijst):
			_weiger(_("'{0}' van de wijk is geen lijst van hoogstens {1} objecten.").format(veld, grens), "wijk_ongeldig")
	tekst = json.dumps(wijk, ensure_ascii=False, sort_keys=True)
	if len(tekst.encode()) > MAX_BYTES:
		_weiger(_("De wijk is groter dan 2 MB."), "wijk_te_groot")
	return tekst


def _samenvatting(wijk, revisie: int) -> dict:
	wijk = wijk if isinstance(wijk, dict) else {}
	kavels = [k for k in wijk.get("kavels") or [] if isinstance(k, dict)]
	return {
		"revisie": revisie,
		"naam": wijk.get("naam") if isinstance(wijk.get("naam"), str) else None,
		"types": len(wijk.get("types") or []),
		"kavels": len(kavels),
		"woningen": sum(1 for k in kavels if k.get("type")),
		"verkocht": sum(1 for k in kavels if k.get("status") == "verkocht"),
	}


def _wijk(tekst):
	wijk = json.loads(tekst) if isinstance(tekst, str) and tekst else tekst
	return wijk if isinstance(wijk, dict) else None


def document(project) -> dict:
	"""De wijk van het project (`None` zolang er niets bewaard is), de revisie en of deze gebruiker mag bewaren."""
	project = issues._project(project)
	issues._vereis_lezen(project)
	return {
		"wijk": _wijk(project.woningen),
		"revisie": cint(project.woningen_revisie),
		"mag_wijzigen": bool(issues._schrijver(project)) and not issues._gearchiveerd(project),
	}


def bewaar(project, wijk, revisie) -> dict:
	"""Bewaart de hele wijk als de volgende revisie; `revisie` is de revisie die geladen was."""
	project = issues._project(project)
	issues._vereis_meedoen(project)
	if not issues._schrijver(project):
		frappe.throw(_("Alleen wie in de modelmap mag schrijven, kan de wijk bewaren."), frappe.PermissionError)
	tekst = controleer(wijk)
	# De rij op slot tot het einde van het verzoek: twee bewaringen tegelijk krijgen niet dezelfde revisie.
	huidig = frappe.db.get_value(PROJECT, project.name, ["woningen", "woningen_revisie"], as_dict=True, for_update=True)
	if cint(revisie) != cint(huidig.woningen_revisie):
		_weiger(_("Iemand anders heeft de wijk intussen opgeslagen. Laad hem opnieuw."), "revisie_verouderd", issues.VerouderdeVersie)
	volgende = cint(huidig.woningen_revisie) + 1
	frappe.db.set_value(PROJECT, project.name, {"woningen": tekst, "woningen_revisie": volgende})
	audit.schrijf(
		"wijk bewaard",
		project,
		_samenvatting(_wijk(huidig.woningen), cint(huidig.woningen_revisie)),
		_samenvatting(wijk, volgende),
	)
	project.reload()
	return document(project)
