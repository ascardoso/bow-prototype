#!/usr/bin/env python3
"""Combine page.html, string.js and bodies.json (made by prepare.mjs) into single-file pages.

index.html is the public page. Of the recorded bodies it has only those in PUBLIC.
Bow.html has every recorded body found, and is for private use.
"""
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
FARINA = ("langhof", "cello")         # the cello is made from the Langhof recording
STUDY = ("klimke", "klimke-cello", "levaggi", "levaggi-cello", "stoppani", "stoppani-cello")
PUBLIC = FARINA + STUDY               # take FARINA out to publish without his recording
PRIVATE_NOTE = "<!-- Private copy, with recordings that are not in the public page. -->\n"
FARINA_NOTE = """<!-- The Langhof violin, and the cello made from it, come from a recording in Angelo Farina's collection
     (angelofarina.it). The MIT licence of this program does not cover them. -->
"""
STUDY_NOTE = """<!-- The Klimke, Levaggi and Stoppani violins, and the cellos made from them, are adapted from the CNSM Dataset
     by Hugo Pauget Ballesteros, 2026 (doi.org/10.5281/zenodo.18696786), under CC BY 4.0. -->
"""
FARINA_CREDIT = """%s from <a href="https://www.angelofarina.it/Public/IMP-RESP/Violins/">Angelo Farina's collection</a>. """
STUDY_CREDIT = """Klimke, Levaggi and Stoppani are adapted from the <a href="https://doi.org/10.5281/zenodo.18696786">CNSM Dataset</a> by Hugo Pauget Ballesteros, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. """


def read(name):
    with open(os.path.join(here, name), encoding="utf-8") as f:
        return f.read()


def write(name, bodies, note, recordings):
    ids = [body["id"] for body in bodies["bodies"]]
    credit = ""
    if any(i not in STUDY for i in ids):
        note, credit = note + FARINA_NOTE, FARINA_CREDIT % recordings
    if any(i in STUDY for i in ids):
        note, credit = note + STUDY_NOTE, credit + STUDY_CREDIT
    page = read("page.html").replace("/*CREDIT*/", note)
    page = page.replace("/*CREDITLINE*/", '  <p id="credit">' + credit + "Each cello is the violin of the same name, scaled up.</p>\n" if credit else "")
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
    write("index.html", {"none": bodies["none"], "bodies": public}, "", "Langhof is")
if bodies["bodies"]:
    write("Bow.html", bodies, PRIVATE_NOTE, "The other recordings are")
