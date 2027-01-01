import fs from "node:fs";
import assert from "node:assert/strict";
const read = (path) => JSON.parse(fs.readFileSync(path, "utf8"));
const input = read(process.argv[2]);
const locale = new Intl.Locale(input.locale);
const fields = (value, expected) => {
  assert.deepEqual(Object.keys(value).sort(), expected.sort());
  for (const [key, s] of Object.entries(value))
    assert(
      typeof s === "string" && s.trim() && s.length < 500,
      "Invalid translation for " + key,
    );
};
const ids = read("content/lingua/concepts.json").map((x) => x.id);
fields(input.phrases, ids);
fields(
  input.interface,
  Object.keys(read("content/world-languages/interface.json").en),
);
if (input.romanization) fields(input.romanization, ids);
const forms = new Map();
for (const [key, text] of Object.entries(input.phrases)) {
  const form = text
    .normalize("NFC")
    .toLocaleLowerCase(input.locale)
    .replace(/[\p{P}\s]/gu, "");
  assert(form, "Missing content for " + key);
  if (forms.has(form))
    console.warn("Check shared phrase", key, forms.get(form));
  forms.set(form, key);
}
assert(forms.size >= 3, "Insufficient distinct alternatives");
console.log(
  locale.toString(),
  ids.length,
  "concepts · interface complete · linguistic review still required",
);
