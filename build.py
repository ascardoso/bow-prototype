#!/usr/bin/env python3
"""Combine page.html, string.js and bodies.json (made by prepare.mjs) into single-file pages.

index.html is the public page. Of the recorded bodies it has only those in PUBLIC.
Bow.html has every recorded body found, and is for private use.
"""
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
PUBLIC = ("langhof", "cello")         # the cello is made from the Langhof recording
PRIVATE_NOTE = "<!-- Private copy, with recordings that are not in the public page. -->\n"
PUBLIC_NOTE = """<!-- The Langhof body, and the Cello made from it, come from a recording in Angelo Farina's collection
     (angelofarina.it). The MIT licence of this program does not cover them. -->
"""
CREDIT_LINE = """  <p id="credit">%s from <a href="https://www.angelofarina.it/Public/IMP-RESP/Violins/">Angelo Farina's collection</a>. The cello is the Langhof violin, scaled up.</p>
"""


def read(name):
    with open(os.path.join(here, name), encoding="utf-8") as f:
        return f.read()


def write(name, bodies, note, recordings):
    page = read("page.html").replace("/*CREDIT*/", note)
    page = page.replace("/*CREDITLINE*/", CREDIT_LINE % recordings if recordings else "")
    page = page.replace("/*BODIES*/", json.dumps(bodies))
    with open(os.path.join(here, name), "w", encoding="utf-8") as f:
        f.write(page.replace("/*STRING*/", read("string.js")))
    print("wrote " + name)


bodies = json.loads(read("bodies.json"))
public = [body for body in bodies["bodies"] if body["id"] in PUBLIC]
if public:
    write("index.html", {"none": bodies["none"], "bodies": public}, PUBLIC_NOTE, "Langhof body recording")
else:
    print("index.html not written: it needs bodies/LANGHOF.WAV (see README.md)")
if bodies["bodies"]:
    write("Bow.html", bodies, PRIVATE_NOTE, "Body recordings")
