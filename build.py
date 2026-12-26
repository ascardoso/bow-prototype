#!/usr/bin/env python3
"""Combine page.html, string.js and bodies.json (made by prepare.mjs) into single-file pages.

index.html is the public page. Of the recorded bodies it has only those in PUBLIC.
Bow.html has every recorded body found, and is for private use.
"""
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
STUDY = ("levaggi", "levaggi-cello")
CARDON = ("cardon", "cardone")        # tuned here, from a recording in Conner's IR Library
PUBLIC = CARDON + STUDY
FREE = "free-"                        # ids of the pe_mace recordings, kept to the private page
CONNER = "conner-"                    # and of those from Conner's IR Library
PRIVATE_NOTE = "<!-- Private copy, with recordings that are not in the public page. -->\n"
FARINA_NOTE = """<!-- Klotz, Calcani and Viola are recordings in Angelo Farina's collection
     (angelofarina.it). The MIT licence of this program does not cover them. -->
"""
STUDY_NOTE = """<!-- The Levaggi violin, and the cello made from it, are adapted from the CNSM Dataset
     by Hugo Pauget Ballesteros, 2026 (doi.org/10.5281/zenodo.18696786), under CC BY 4.0. -->
"""
FARINA_CREDIT = """%s from <a href="https://www.angelofarina.it/Public/IMP-RESP/Violins/">Angelo Farina's collection</a>. """
FREE_CREDIT = """Violin 1, Violin 3, Cello 1, Cello 2, Final v3 and Réponse, where present, are recordings by <a href="https://freesound.org/people/pe_mace/packs/38764/">pe_mace on Freesound</a>. """
CONNER_CREDIT = """Conner sweep, Conner body, Toy erhu, Rawap, Dramyin and Ukulele, where present, are from <a href="https://github.com/itsmusician/IR-Library">Conner's IR Library</a> (MIT licence). """
CARDON_NOTE = """<!-- The Cardon violin and the Cardone cello are made from Violin Sweep in Conner's IR Library
     (github.com/itsmusician/IR-Library), under this licence:

%s
-->
"""
CARDON_CREDIT = """Cardon and Cardone were tuned for this page, from a violin recording in <a href="https://github.com/itsmusician/IR-Library">Conner's IR Library</a> (MIT licence). """
STUDY_CREDIT = """Levaggi is adapted from the <a href="https://doi.org/10.5281/zenodo.18696786">CNSM Dataset</a> by Hugo Pauget Ballesteros, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. """


def read(name):
    with open(os.path.join(here, name), encoding="utf-8") as f:
        return f.read()


def write(name, bodies, note, recordings):
    ids = [body["id"] for body in bodies["bodies"]]
    credit = ""
    if any(i not in STUDY and not i.startswith((FREE, CONNER, "bright-", "cardon")) for i in ids):
        note, credit = note + FARINA_NOTE, FARINA_CREDIT % recordings
    if any(i in STUDY for i in ids):
        note, credit = note + STUDY_NOTE, credit + STUDY_CREDIT
    if any(i in CARDON for i in ids):
        note, credit = note + CARDON_NOTE % read("LICENSE-IR-Library.md").strip(), credit + CARDON_CREDIT
    if any(i.startswith(FREE) for i in ids):
        credit += FREE_CREDIT
    if any(i.startswith(CONNER) for i in ids):
        credit += CONNER_CREDIT
    page = read("page.html").replace("/*CREDIT*/", note)
    page = page.replace("/*CREDITLINE*/", '  <p id="credit">' + credit + "The cellos are violins scaled up: Cardone from Cardon, and the Levaggi cello from the Levaggi violin.</p>\n" if credit else "")
    page = page.replace("/*BODIES*/", json.dumps(bodies))
    with open(os.path.join(here, name), "w", encoding="utf-8") as f:
        f.write(page.replace("/*STRING*/", read("string.js")))
    print("wrote " + name)


bodies = json.loads(read("bodies.json"))
public = [body for body in bodies["bodies"] if body["id"] in PUBLIC]
missing = [i for i in PUBLIC if i not in [body["id"] for body in public]]
if missing:
    print("index.html not written: bodies.json lacks " + ", ".join(missing) + " (see README.md)")
else:
    write("index.html", {"none": bodies["none"], "bodies": public}, "", "")
if bodies["bodies"]:
    write("Bow.html", bodies, PRIVATE_NOTE, "Klotz, Calcani and Viola are")
