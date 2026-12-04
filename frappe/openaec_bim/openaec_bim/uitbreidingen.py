"""Gegevens van de uitbreidingen van de viewer per project, zoals de koppelingen van tekeningen en het assetregister.

Net als de wijk van Woningen (`woningen.py`) één JSON-document per uitbreiding en project, met dezelfde regels: lezen
mag wie de modelmap mag lezen, bewaren wie erin mag schrijven, en bewaren gaat met de geladen revisie (foutcode
`revisie_verouderd` als iemand anders intussen bewaarde). De inhoud leest de viewer zelf na; hier alleen de naam, de
grootte en de revisie. In het auditlog komt per bewaring een regel met de revisie en de grootte.
"""

import json
import re

import frappe
from frappe import _
from frappe.utils import cint

from openaec_bim import audit, issues

DOCTYPE = "BIM Uitbreiding"
MAX_BYTES = 4 * 1024 * 1024
# Dezelfde namen als de lokale server van de kern (kern/src/openbim_kern/local/server.py).
NAAM = re.compile(r"[a-z][a-z0-9_-]{0,39}")


def _weiger(melding: str, foutcode: str, uitzondering=frappe.ValidationError):
	from openaec_storage.rechten import weiger

	weiger(melding, foutcode, uitzondering)


def _naam(uitbreiding) -> str:
	if not isinstance(uitbreiding, str) or not NAAM.fullmatch(uitbreiding):
		_weiger(_("'{0}' is geen geldige naam van een uitbreiding.").format(uitbreiding), "uitbreiding_ongeldig")
	return uitbreiding


def _rij(project, uitbreiding: str, voor_bijwerken: bool = False):
	return frappe.db.get_value(
		DOCTYPE,
		{"project": project.name, "uitbreiding": uitbreiding},
		["name", "gegevens", "revisie"],
		as_dict=True,
		for_update=voor_bijwerken,
	)


def document(project, uitbreiding) -> dict:
	"""De gegevens (`None` zolang er niets bewaard is), de revisie en of deze gebruiker mag bewaren."""
	uitbreiding = _naam(uitbreiding)
	project = issues._project(project)
	issues._vereis_lezen(project)
	rij = _rij(project, uitbreiding)
	gegevens = rij.gegevens if rij else None
	return {
		"gegevens": json.loads(gegevens) if isinstance(gegevens, str) and gegevens else None,
		"revisie": cint(rij.revisie) if rij else 0,
		"mag_wijzigen": bool(issues._schrijver(project)) and not issues._gearchiveerd(project),
	}


def bewaar(project, uitbreiding, gegevens, revisie) -> dict:
	"""Bewaart de gegevens als de volgende revisie; `revisie` is de revisie die geladen was."""
	uitbreiding = _naam(uitbreiding)
	project = issues._project(project)
	issues._vereis_meedoen(project)
	if not issues._schrijver(project):
		frappe.throw(_("Alleen wie in de modelmap mag schrijven, kan dit bewaren."), frappe.PermissionError)
	tekst = json.dumps(gegevens, ensure_ascii=False, sort_keys=True)
	if len(tekst.encode()) > MAX_BYTES:
		_weiger(_("De gegevens van de uitbreiding zijn groter dan 4 MB."), "gegevens_te_groot")
	# De rij op slot tot het einde van het verzoek: twee bewaringen tegelijk krijgen niet dezelfde revisie. De eerste
	# bewaring maakt de rij; komt een andere haar voor, dan botst de naam en is deze bewaring verouderd.
	huidig = _rij(project, uitbreiding, voor_bijwerken=True)
	if cint(revisie) != (cint(huidig.revisie) if huidig else 0):
		_weiger(_("Iemand anders heeft dit intussen opgeslagen. Laad het opnieuw."), "revisie_verouderd", issues.VerouderdeVersie)
	volgende = (cint(huidig.revisie) if huidig else 0) + 1
	if huidig:
		frappe.db.set_value(DOCTYPE, huidig.name, {"gegevens": tekst, "revisie": volgende})
	else:
		try:
			frappe.get_doc(
				{"doctype": DOCTYPE, "project": project.name, "uitbreiding": uitbreiding, "gegevens": tekst, "revisie": volgende}
			).insert(ignore_permissions=True)
		except frappe.DuplicateEntryError:
			_weiger(_("Iemand anders heeft dit intussen opgeslagen. Laad het opnieuw."), "revisie_verouderd", issues.VerouderdeVersie)
	audit.schrijf(
		f"{uitbreiding} bewaard",
		project,
		{"revisie": cint(huidig.revisie) if huidig else 0},
		{"revisie": volgende, "bytes": len(tekst.encode())},
	)
	return document(project, uitbreiding)
