function slugify(value) {
  return String(value).toLowerCase().trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "");
}

module.exports = slugify;
