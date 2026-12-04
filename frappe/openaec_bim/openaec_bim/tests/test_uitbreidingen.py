import json

import frappe
from openaec_storage import api as opslag
from openaec_storage.tests.hulp import foutcode, upload

from openaec_bim import api, api_coordinatie, issues, uitbreidingen
from openaec_bim.tests.hulp import ProjectTest

ASSETS = {"versie": 1, "categorieen": [], "assets": [{"id": "a1", "code": "LBK-01", "element": {"bestand": "f", "globalid": "g"}}]}


class TestUitbreidingen(ProjectTest):
	def test_leeg_tot_de_eerste_bewaring(self):
		self.assertEqual(api_coordinatie.uitbreiding(self.map, "assets"), {"gegevens": None, "revisie": 0, "mag_wijzigen": True})

	def test_bewaren_en_teruglezen_per_uitbreiding(self):
		bewaard = api_coordinatie.uitbreiding_bewaar(self.map, "assets", json.dumps(ASSETS), 0)
		self.assertEqual(bewaard, {"gegevens": ASSETS, "revisie": 1, "mag_wijzigen": True})
		self.assertEqual(api_coordinatie.uitbreiding(self.map, "assets"), bewaard)
		tweede = api_coordinatie.uitbreiding_bewaar(self.map, "assets", {**ASSETS, "assets": []}, 1)
		self.assertEqual((tweede["revisie"], tweede["gegevens"]["assets"]), (2, []))
		# Een andere uitbreiding van hetzelfde project staat los daarvan.
		self.assertEqual(api_coordinatie.uitbreiding(self.map, "tekeningen")["revisie"], 0)
		self.assertEqual(frappe.db.count(uitbreidingen.DOCTYPE, {"project": self.project}), 1)

	def test_een_oude_revisie_wordt_geweigerd(self):
		api_coordinatie.uitbreiding_bewaar(self.map, "tekeningen", {"koppelingen": {}}, 0)
		code = foutcode(self, issues.VerouderdeVersie, api_coordinatie.uitbreiding_bewaar, self.map, "tekeningen", {"x": 1}, 0)
		self.assertEqual(code, "revisie_verouderd")
		self.assertEqual(api_coordinatie.uitbreiding(self.map, "tekeningen")["gegevens"], {"koppelingen": {}})

	def test_een_lezer_leest_maar_bewaart_niet(self):
		api_coordinatie.uitbreiding_bewaar(self.map, "assets", ASSETS, 0)
		frappe.set_user(self.lezer)
		gelezen = api_coordinatie.uitbreiding(self.map, "assets")
		self.assertEqual((gelezen["gegevens"], gelezen["mag_wijzigen"]), (ASSETS, False))
		self.assertRaises(frappe.PermissionError, api_coordinatie.uitbreiding_bewaar, self.map, "assets", ASSETS, 1)
		frappe.set_user(self.buiten)
		self.assertRaises(frappe.PermissionError, api_coordinatie.uitbreiding, self.map, "assets")

	def test_ongeldige_naam_en_te_grote_gegevens(self):
		for naam in ("Assets", "../x", "", "a" * 41):
			self.assertEqual(
				foutcode(self, frappe.ValidationError, api_coordinatie.uitbreiding, self.map, naam), "uitbreiding_ongeldig"
			)
		groot = {"x": "y" * (uitbreidingen.MAX_BYTES + 1)}
		self.assertEqual(
			foutcode(self, frappe.ValidationError, api_coordinatie.uitbreiding_bewaar, self.map, "assets", groot, 0), "gegevens_te_groot"
		)

	def test_het_auditlog_krijgt_revisie_en_grootte(self):
		api_coordinatie.uitbreiding_bewaar(self.map, "assets", ASSETS, 0)
		regel = frappe.get_last_doc("BIM Auditregel", {"object": self.project, "handeling": "assets bewaard"})
		self.assertEqual(regel.bron, "gastpagina")
		self.assertEqual(json.loads(regel.na)["revisie"], 1)


class TestDocumenten(ProjectTest):
	def test_de_pdfs_van_de_modelmap_met_hun_submap(self):
		sub = opslag.maak_map(ruimte=self.ruimte, naam="Tekeningen", bovenliggende=self.map)["map"]
		plattegrond = upload(self.ruimte, "A-100 Plattegrond.pdf", b"%PDF-1.4 a", map_naam=sub)["bestand"]
		upload(self.ruimte, "Handleiding LBK.PDF", b"%PDF-1.4 bb", map_naam=self.map)
		upload(self.ruimte, "notities.txt", b"geen pdf", map_naam=self.map)
		gevonden = {d["naam"]: d for d in api.documenten(self.map)}
		self.assertEqual(set(gevonden), {"A-100 Plattegrond", "Handleiding LBK"})
		self.assertEqual(
			gevonden["A-100 Plattegrond"],
			{"bron": {"soort": "bestand", "sleutel": plattegrond, "versie": "1"}, "naam": "A-100 Plattegrond", "map": "Tekeningen", "bytes": 10},
		)
		self.assertEqual(gevonden["Handleiding LBK"]["map"], "")
		frappe.set_user(self.buiten)
		self.assertRaises(frappe.PermissionError, api.documenten, self.map)
