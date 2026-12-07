import json

import frappe
from openaec_storage.tests.hulp import foutcode

from openaec_bim import api_coordinatie, issues, woningen
from openaec_bim.tests.hulp import ProjectTest

WIJK = {
	"versie": 1,
	"naam": "De Hoef",
	"types": [{"id": "rij", "naam": "Rijwoning", "prijs": 325000, "opties": [{"id": "uitbouw", "prijs": 14500}]}],
	"kavels": [
		{"id": "k1", "nummer": "1", "type": "rij", "opties": ["uitbouw"], "status": "verkocht"},
		{"id": "k2", "nummer": "2", "type": None, "opties": [], "status": "vrij"},
	],
}


class TestWoningen(ProjectTest):
	def test_leeg_tot_de_eerste_bewaring(self):
		self.assertEqual(api_coordinatie.woningen(self.map), {"wijk": None, "revisie": 0, "mag_wijzigen": True})

	def test_bewaren_en_teruglezen(self):
		bewaard = api_coordinatie.woningen_bewaar(self.map, json.dumps(WIJK), 0)
		self.assertEqual(bewaard, {"wijk": WIJK, "revisie": 1, "mag_wijzigen": True})
		self.assertEqual(api_coordinatie.woningen(self.map), bewaard)
		tweede = api_coordinatie.woningen_bewaar(self.map, {**WIJK, "naam": "De Hoef II"}, 1)
		self.assertEqual((tweede["revisie"], tweede["wijk"]["naam"]), (2, "De Hoef II"))

	def test_een_oude_revisie_wordt_geweigerd(self):
		api_coordinatie.woningen_bewaar(self.map, WIJK, 0)
		code = foutcode(self, issues.VerouderdeVersie, api_coordinatie.woningen_bewaar, self.map, {**WIJK, "naam": "Later"}, 0)
		self.assertEqual(code, "revisie_verouderd")
		self.assertEqual(api_coordinatie.woningen(self.map)["wijk"]["naam"], "De Hoef")

	def test_een_lezer_leest_maar_bewaart_niet(self):
		api_coordinatie.woningen_bewaar(self.map, WIJK, 0)
		frappe.set_user(self.lezer)
		gelezen = api_coordinatie.woningen(self.map)
		self.assertEqual((gelezen["wijk"], gelezen["mag_wijzigen"]), (WIJK, False))
		self.assertRaises(frappe.PermissionError, api_coordinatie.woningen_bewaar, self.map, WIJK, 1)
		frappe.set_user(self.buiten)
		self.assertRaises(frappe.PermissionError, api_coordinatie.woningen, self.map)

	def test_ongeldige_en_te_grote_wijken(self):
		for slecht in ({"kavels": "geen lijst"}, {"types": [1, 2]}, {"kavels": [{}] * (woningen.MAX_KAVELS + 1)}):
			self.assertEqual(foutcode(self, frappe.ValidationError, api_coordinatie.woningen_bewaar, self.map, slecht, 0), "wijk_ongeldig")
		self.assertRaises(frappe.ValidationError, api_coordinatie.woningen_bewaar, self.map, "[1]", 0)
		groot = {"naam": "x" * (woningen.MAX_BYTES + 1)}
		self.assertEqual(foutcode(self, frappe.ValidationError, api_coordinatie.woningen_bewaar, self.map, groot, 0), "wijk_te_groot")
		self.assertEqual(api_coordinatie.woningen(self.map)["revisie"], 0)

	def test_het_auditlog_krijgt_de_aantallen(self):
		api_coordinatie.woningen_bewaar(self.map, WIJK, 0)
		regel = frappe.get_last_doc("BIM Auditregel", {"object": self.project, "handeling": "wijk bewaard"})
		self.assertEqual(regel.bron, "gastpagina")
		self.assertEqual(
			json.loads(regel.na),
			{"revisie": 1, "naam": "De Hoef", "types": 1, "kavels": 2, "woningen": 1, "verkocht": 1},
		)
		self.assertEqual(json.loads(regel.voor)["kavels"], 0)
