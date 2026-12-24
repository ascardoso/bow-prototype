#!/usr/bin/env python3
"""Put string.js and bodies.json (made by prepare.mjs) into page.html to make Bow.html, one file that opens by itself."""
import os
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "page.html"), encoding="utf-8") as f:
    page = f.read()
with open(os.path.join(here, "string.js"), encoding="utf-8") as f:
    page = page.replace("/*STRING*/", f.read())
with open(os.path.join(here, "bodies.json"), encoding="utf-8") as f:
    page = page.replace("/*BODIES*/", f.read())
with open(os.path.join(here, "Bow.html"), "w", encoding="utf-8") as f:
    f.write(page)
print("wrote Bow.html")
