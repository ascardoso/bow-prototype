#!/usr/bin/env python3
"""Combine page.html, string.js and bodies.json (made by prepare.mjs) into single-file pages.

index.html is the public page: it never contains recordings.
Bow.html also has the recorded bodies, if there are any, and is for private use.
"""
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
CREDIT = """<!-- Private copy. The Klotz, Calcani, Langhof and Viola bodies, and the Cello made from Langhof,
     come from Angelo Farina's collection (angelofarina.it). Ask him before publishing this file. -->
"""


def read(name):
    with open(os.path.join(here, name), encoding="utf-8") as f:
        return f.read()


def write(name, bodies, credit):
    page = read("page.html").replace("/*CREDIT*/", credit).replace("/*BODIES*/", json.dumps(bodies))
    with open(os.path.join(here, name), "w", encoding="utf-8") as f:
        f.write(page.replace("/*STRING*/", read("string.js")))
    print("wrote " + name)


bodies = json.loads(read("bodies.json"))
write("index.html", {"none": bodies["none"], "bodies": []}, "")
if bodies["bodies"]:
    write("Bow.html", bodies, CREDIT)
